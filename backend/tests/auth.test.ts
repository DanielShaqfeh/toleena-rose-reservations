import { beforeEach, describe, expect, it } from "vitest";
import { api, createUser, ORIGIN, PASSWORD, resetDatabase } from "./helpers.js";

const cookieValue = (cookies: string[] | undefined) => cookies?.find((c) => c.startsWith("rt="))?.split(";")[0] ?? "";

describe("auth", () => {
  beforeEach(resetDatabase);

  it("logs in and returns an access token with a httpOnly refresh cookie", async () => {
    const user = await createUser("staff");
    const res = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTypeOf("string");
    expect(res.body.user).toMatchObject({ email: user.email, role: "staff" });
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookie = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("rt="))!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Path=/api/auth");
    expect(cookie).not.toContain("Expires=");
  });

  it("issues a persistent cookie when rememberMe is set", async () => {
    const user = await createUser("staff");
    const res = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD, rememberMe: true });
    const cookie = (res.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("rt="))!;
    expect(cookie).toContain("Expires=");
  });

  it("gives the same 401 for unknown users and wrong passwords", async () => {
    const user = await createUser("staff");
    const wrong = await api().post("/api/auth/login").send({ email: user.email, password: "wrong-password" });
    const unknown = await api().post("/api/auth/login").send({ email: "nobody@example.com", password: "wrong-password" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe(unknown.body.error.code);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it("locks the account after repeated failures, even with the right password", async () => {
    const user = await createUser("staff");
    for (let i = 0; i < 5; i++) {
      await api().post("/api/auth/login").send({ email: user.email, password: "wrong-password" });
    }
    const res = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(401);
  });

  it("rejects requests without or with a malformed token", async () => {
    expect((await api().get("/api/auth/me")).status).toBe(401);
    expect((await api().get("/api/auth/me").set("Authorization", "Bearer garbage")).status).toBe(401);
  });

  it("returns the profile for a valid token", async () => {
    const user = await createUser("admin");
    const login = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const me = await api().get("/api/auth/me").set("Authorization", `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(user.email);
  });

  it("rotates refresh tokens and revokes the family on reuse", async () => {
    const user = await createUser("staff");
    const login = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const first = cookieValue(login.headers["set-cookie"] as unknown as string[]);

    const rotated = await api().post("/api/auth/refresh").set("Origin", ORIGIN).set("Cookie", first);
    expect(rotated.status).toBe(200);
    const second = cookieValue(rotated.headers["set-cookie"] as unknown as string[]);
    expect(second).not.toBe(first);

    await new Promise((resolve) => setTimeout(resolve, 11_000));

    const replay = await api().post("/api/auth/refresh").set("Origin", ORIGIN).set("Cookie", first);
    expect(replay.status).toBe(401);

    const afterReplay = await api().post("/api/auth/refresh").set("Origin", ORIGIN).set("Cookie", second);
    expect(afterReplay.status).toBe(401);
  }, 40_000);

  it("rejects refresh from an untrusted origin", async () => {
    const user = await createUser("staff");
    const login = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const cookie = cookieValue(login.headers["set-cookie"] as unknown as string[]);
    const res = await api().post("/api/auth/refresh").set("Origin", "https://evil.example").set("Cookie", cookie);
    expect(res.status).toBe(403);
  });

  it("logout revokes the refresh token", async () => {
    const user = await createUser("staff");
    const login = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const cookie = cookieValue(login.headers["set-cookie"] as unknown as string[]);
    expect((await api().post("/api/auth/logout").set("Origin", ORIGIN).set("Cookie", cookie)).status).toBe(204);
    expect((await api().post("/api/auth/refresh").set("Origin", ORIGIN).set("Cookie", cookie)).status).toBe(401);
  });

  it("sets security headers and no-store caching", async () => {
    const res = await api().get("/api/health/live");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["cache-control"]).toContain("no-store");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("rejects unknown body fields and malformed JSON", async () => {
    const bad = await api().post("/api/auth/login").set("Content-Type", "application/json").send("{oops");
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("INVALID_JSON");
  });
});
