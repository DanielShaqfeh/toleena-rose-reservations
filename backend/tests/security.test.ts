import { SignJWT } from "jose";
import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "../src/db/client.js";
import { api, createUser, nextWeekday, resetDatabase, signIn, validReservation } from "./helpers.js";
import { linkIn, sentMail } from "./mail.js";

const forge = (secret: string, overrides: { sub?: string; aud?: string; iss?: string; exp?: string } = {}) =>
  (userId: string) =>
    new SignJWT({ role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(overrides.sub ?? userId)
      .setIssuer(overrides.iss ?? "toleena-rose-api")
      .setAudience(overrides.aud ?? "toleena-rose-web")
      .setIssuedAt()
      .setExpirationTime(overrides.exp ?? "5m")
      .sign(new TextEncoder().encode(secret));

describe("security", () => {
  beforeEach(resetDatabase);

  it("rejects forged, mis-addressed and expired tokens", async () => {
    const staff = await signIn("staff");
    const real = process.env.JWT_ACCESS_SECRET!;
    const tokens = [
      await forge("another-secret-another-secret-another-secret")(staff.user.id),
      await forge(real, { aud: "someone-else" })(staff.user.id),
      await forge(real, { iss: "someone-else" })(staff.user.id),
      await forge(real, { exp: "-10s" })(staff.user.id),
      `${Buffer.from('{"alg":"none"}').toString("base64url")}.${Buffer.from(`{"sub":"${staff.user.id}"}`).toString("base64url")}.`,
    ];
    for (const token of tokens) {
      expect((await api().get("/api/auth/me").set("Authorization", `Bearer ${token}`)).status).toBe(401);
    }
    expect((await api().get("/api/auth/me").set("Authorization", `Bearer ${await forge(real)(staff.user.id)}`)).status).toBe(200);
  });

  it("never lets a token act as a role it does not hold", async () => {
    const staff = await signIn("staff");
    const token = await forge(process.env.JWT_ACCESS_SECRET!)(staff.user.id);
    expect((await api().get("/api/staff").set("Authorization", `Bearer ${token}`)).status).toBe(403);
    expect((await api().get("/api/audit-logs").set("Authorization", `Bearer ${token}`)).status).toBe(403);
  });

  it("treats SQL metacharacters in input as plain text", async () => {
    const admin = await signIn("admin");
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    const created = await api()
      .post("/api/reservations")
      .set(admin.auth)
      .send(validReservation({ date, clientName: "Robert'); DROP TABLE reservations;--" }));
    expect(created.status).toBe(201);

    for (const payload of ["' OR '1'='1", "'; DROP TABLE users;--", "%", "_", "\\"]) {
      const res = await api().get("/api/reservations").query({ search: payload }).set(admin.auth);
      expect(res.status).toBe(200);
    }
    const byName = await api().get("/api/reservations").query({ search: "DROP TABLE" }).set(admin.auth);
    expect(byName.body.total).toBe(1);
    const tables = await db.execute(sql`select count(*)::int as n from reservations`);
    expect((tables.rows[0] as { n: number }).n).toBe(1);

    expect((await api().get("/api/reservations/RSV-0001' OR '1'='1").set(admin.auth)).status).toBe(400);
    expect((await api().get("/api/reservations?type=morning'--").set(admin.auth)).status).toBe(400);
    expect((await api().post("/api/auth/login").send({ email: "a@b.co' OR '1'='1", password: "x" })).status).toBe(400);
  });

  it("rejects oversized bodies and unexpected fields", async () => {
    const admin = await signIn("admin");
    const huge = await api().post("/api/reservations").set(admin.auth).send({ notes: "x".repeat(200_000) });
    expect(huge.status).toBe(413);
    const extra = await api().patch("/api/settings").set(admin.auth).send({ discount: { months: [1], amount: 1, extra: true } });
    expect(extra.status).toBe(400);
    const roleInjection = await api().post("/api/staff").set(admin.auth).send({ name: "x", email: "x@example.com", role: "superadmin" });
    expect(roleInjection.status).toBe(400);
  });

  it("does not leak internals in errors", async () => {
    const res = await api().get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|select |postgres/i);
    const bad = await api().post("/api/auth/login").set("Content-Type", "application/json").send("{bad");
    expect(JSON.stringify(bad.body)).not.toMatch(/stack|node_modules/i);
  });

  it("never returns password hashes or token hashes", async () => {
    const admin = await signIn("admin");
    for (const path of ["/api/auth/me", "/api/staff", "/api/audit-logs"]) {
      const res = await api().get(path).set(admin.auth);
      expect(JSON.stringify(res.body)).not.toMatch(/argon2|passwordHash|tokenHash/i);
    }
  });

  it("invalidates emailed links when a pending member's email changes", async () => {
    const admin = await signIn("admin");
    const created = await api().post("/api/staff").set(admin.auth).send({ name: "Sara", email: "sara@example.com", role: "staff" });
    const { token } = linkIn(sentMail[0]!);
    await api().patch(`/api/staff/${created.body.staff.id}`).set(admin.auth).send({ email: "sara.new@example.com" });
    expect((await api().get(`/api/invites/${token}`)).status).toBe(404);
  });

  it("removes access immediately when a member is deactivated by deletion", async () => {
    const admin = await signIn("admin");
    const member = await signIn("staff");
    expect((await api().get("/api/reservations").set(member.auth)).status).toBe(200);
    await api().delete(`/api/staff/${member.user.id}`).set(admin.auth);
    expect((await api().get("/api/reservations").set(member.auth)).status).toBe(401);
    const cookie = member.cookies.find((c) => c.startsWith("rt="))!.split(";")[0]!;
    expect((await api().post("/api/auth/refresh").set("Origin", "http://localhost:5173").set("Cookie", cookie)).status).toBe(401);
  });

  it("does not accept a locked account's correct password until the lock ends", async () => {
    const user = await createUser("staff");
    for (let i = 0; i < 5; i++) await api().post("/api/auth/login").send({ email: user.email, password: "wrong-Password1" });
    expect((await api().post("/api/auth/login").send({ email: user.email, password: "Str0ngPassw0rd" })).status).toBe(401);
  });
});
