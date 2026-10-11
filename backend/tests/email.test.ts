import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, createUser, PASSWORD, resetDatabase, signIn, nextWeekday, validReservation } from "./helpers.js";
import { linkIn, sentMail } from "./mail.js";

describe("account emails", () => {
  beforeEach(resetDatabase);

  it("emails an invite when staff are added and the link works", async () => {
    const admin = await signIn("admin");
    const created = await api().post("/api/staff").set(admin.auth).send({ name: "Sara", email: "sara@example.com", role: "staff" });
    expect(created.status).toBe(201);
    expect(created.body.emailSent).toBe(true);
    expect(sentMail).toHaveLength(1);
    expect(sentMail[0]!.to).toBe("sara@example.com");
    const { path, token } = linkIn(sentMail[0]!);
    expect(path).toBe("accept-invite");
    expect((await api().post(`/api/invites/${token}/accept`).send({ password: PASSWORD })).status).toBe(200);
  });

  it("escapes names in the HTML body", async () => {
    const admin = await signIn("admin");
    await api().post("/api/staff").set(admin.auth).send({ name: "<script>x</script>", email: "xss@example.com", role: "staff" });
    expect(sentMail[0]!.html).not.toContain("<script>");
  });

  it("emails a reset link for active accounts and the link sets a new password", async () => {
    const user = await createUser("staff");
    const res = await api().post("/api/auth/forgot-password").send({ email: user.email });
    expect(res.status).toBe(202);
    await vi.waitFor(() => expect(sentMail).toHaveLength(1));
    const { path, token } = linkIn(sentMail[0]!);
    expect(path).toBe("reset-password");
    expect((await api().post(`/api/invites/${token}/accept`).send({ password: "BrandNewPass1" })).status).toBe(200);
    expect((await api().post("/api/auth/login").send({ email: user.email, password: "BrandNewPass1" })).status).toBe(200);
  });

  it("expires reset links after an hour and invite links after 72 hours", async () => {
    const admin = await signIn("admin");
    await api().post("/api/staff").set(admin.auth).send({ name: "Sara", email: "sara@example.com", role: "staff" });
    const invite = linkIn(sentMail[0]!);
    const inviteInfo = await api().get(`/api/invites/${invite.token}`);
    const inviteHours = (new Date(inviteInfo.body.expiresAt).getTime() - Date.now()) / 3_600_000;
    expect(inviteHours).toBeGreaterThan(71.9);
    expect(inviteHours).toBeLessThanOrEqual(72);

    const user = await createUser("staff");
    await api().post("/api/auth/forgot-password").send({ email: user.email });
    await vi.waitFor(() => expect(sentMail).toHaveLength(2));
    const reset = linkIn(sentMail[1]!);
    const resetInfo = await api().get(`/api/invites/${reset.token}`);
    const resetMinutes = (new Date(resetInfo.body.expiresAt).getTime() - Date.now()) / 60_000;
    expect(resetMinutes).toBeGreaterThan(59);
    expect(resetMinutes).toBeLessThanOrEqual(60);
  });

  it("answers identically and sends nothing for unknown or pending accounts", async () => {
    const pending = await createUser("staff", { status: "invited" });
    const known = await api().post("/api/auth/forgot-password").send({ email: pending.email });
    const unknown = await api().post("/api/auth/forgot-password").send({ email: "ghost@example.com" });
    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(known.body).toEqual(unknown.body);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(sentMail).toHaveLength(0);
  });

  it("rate limits repeated requests for the same account", async () => {
    const user = await createUser("staff");
    await api().post("/api/auth/forgot-password").send({ email: user.email });
    await vi.waitFor(() => expect(sentMail).toHaveLength(1));
    await api().post("/api/auth/forgot-password").send({ email: user.email });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(sentMail).toHaveLength(1);
  });

  it("rejects malformed requests", async () => {
    expect((await api().post("/api/auth/forgot-password").send({ email: "nope" })).status).toBe(400);
  });
});

describe("viewer restrictions", () => {
  beforeEach(resetDatabase);

  it("limits viewers to current reservations", async () => {
    const admin = await signIn("admin");
    const viewer = await signIn("viewer");
    const created = await api().post("/api/reservations").set(admin.auth).send(validReservation({ date: nextWeekday(2, 3, [4, 5, 9, 10]) }));
    await api().patch(`/api/reservations/${created.body.id}`).set(admin.auth).send({ status: "cancelled" });

    expect((await api().get("/api/reservations?scope=current").set(viewer.auth)).status).toBe(200);
    expect((await api().get("/api/reservations?scope=all").set(viewer.auth)).status).toBe(403);
    expect((await api().get("/api/reservations?scope=finished").set(viewer.auth)).status).toBe(403);
    expect((await api().get("/api/reservations").set(viewer.auth)).status).toBe(200);
    expect((await api().get(`/api/reservations/${created.body.id}`).set(viewer.auth)).status).toBe(403);
    expect((await api().get("/api/settings").set(viewer.auth)).status).toBe(200);
  });
});
