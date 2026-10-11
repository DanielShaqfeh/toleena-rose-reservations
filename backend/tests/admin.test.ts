import { beforeEach, describe, expect, it } from "vitest";
import { api, insertReservation, shiftDate, today, nextWeekday, PASSWORD, resetDatabase, signIn, validReservation, type Session } from "./helpers.js";

describe("settings", () => {
  let admin: Session;
  let staff: Session;

  beforeEach(async () => {
    await resetDatabase();
    admin = await signIn("admin");
    staff = await signIn("staff");
  });

  it("serves settings to any authenticated user but only admins can change them", async () => {
    const read = await api().get("/api/settings").set(staff.auth);
    expect(read.status).toBe(200);
    expect(read.body.packages).toHaveLength(5);
    expect(read.body.discount.months).toEqual([4, 5, 9, 10]);

    expect((await api().patch("/api/settings").set(staff.auth).send({ discount: { months: [1], amount: 10 } })).status).toBe(403);
    expect((await api().get("/api/settings")).status).toBe(401);
  });

  it("updates the discount and affects new quotes only", async () => {
    const date = nextWeekday(2, 3, [1]);
    const first = await api().post("/api/reservations").set(admin.auth).send(validReservation({ date }));
    const update = await api().patch("/api/settings").set(admin.auth).send({ discount: { months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amount: 40 } });
    expect(update.status).toBe(200);
    const after = await api().get(`/api/reservations/${first.body.id}`).set(admin.auth);
    expect(after.body.totalPrice).toBe(first.body.totalPrice);
    const quote = await api().post("/api/reservations/quote").set(admin.auth).send({ type: "morning", date });
    expect(JSON.stringify(quote.body)).toContain("40");
  });

  it("stores guard and map details for tickets", async () => {
    const save = await api()
      .patch("/api/settings")
      .set(admin.auth)
      .send({ guard: { name: "Abu Ali", phone: "+962 79 555 1234" }, resort: { mapsUrl: "https://maps.app.goo.gl/abc" } });
    expect(save.status).toBe(200);
    const read = await api().get("/api/settings").set(staff.auth);
    expect(read.body.guard).toEqual({ name: "Abu Ali", phone: "+962 79 555 1234" });
    expect(read.body.resort.mapsUrl).toBe("https://maps.app.goo.gl/abc");
    expect((await api().patch("/api/settings").set(admin.auth).send({ resort: { mapsUrl: "javascript:alert(1)" } })).status).toBe(400);
    expect((await api().patch("/api/settings").set(admin.auth).send({ resort: { mapsUrl: "" } })).status).toBe(200);
  });

  it("rejects invalid settings payloads", async () => {
    expect((await api().patch("/api/settings").set(admin.auth).send({ discount: { months: [13], amount: 10 } })).status).toBe(400);
    expect((await api().patch("/api/settings").set(admin.auth).send({ unknown: true })).status).toBe(400);
  });
});

describe("staff management and invites", () => {
  let admin: Session;

  beforeEach(async () => {
    await resetDatabase();
    admin = await signIn("admin");
  });

  it("is admin only", async () => {
    const staff = await signIn("staff");
    expect((await api().get("/api/staff").set(staff.auth)).status).toBe(403);
    expect((await api().get("/api/staff").set(admin.auth)).status).toBe(200);
  });

  it("invites a member who sets a password and signs in", async () => {
    const created = await api().post("/api/staff").set(admin.auth).send({ name: "New Hire", email: "New.Hire@Example.com", role: "staff" });
    expect(created.status).toBe(201);
    const token = created.body.inviteToken as string;

    const info = await api().get(`/api/invites/${token}`);
    expect(info.status).toBe(200);
    expect(info.body.email).toBe("new.hire@example.com");

    expect((await api().post(`/api/invites/${token}/accept`).send({ password: "short" })).status).toBe(400);
    expect((await api().post(`/api/invites/${token}/accept`).send({ password: PASSWORD })).status).toBe(200);
    expect((await api().get(`/api/invites/${token}`)).status).toBe(404);
    expect((await api().post(`/api/invites/${token}/accept`).send({ password: PASSWORD })).status).toBe(404);

    const login = await api().post("/api/auth/login").send({ email: "new.hire@example.com", password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it("rejects duplicate emails", async () => {
    const body = { name: "Dup", email: "dup@example.com", role: "staff" };
    expect((await api().post("/api/staff").set(admin.auth).send(body)).status).toBe(201);
    expect((await api().post("/api/staff").set(admin.auth).send(body)).status).toBe(409);
  });

  it("rejects unknown invite tokens without leaking detail", async () => {
    const res = await api().get(`/api/invites/${"a".repeat(43)}`);
    expect(res.status).toBe(404);
    expect((await api().get("/api/invites/short")).status).toBe(400);
  });

  it("reissues a password reset for active members", async () => {
    const member = await signIn("staff");
    const res = await api().post(`/api/staff/${member.user.id}/link`).set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.purpose).toBe("reset");
    const accept = await api().post(`/api/invites/${res.body.inviteToken}/accept`).send({ password: "An0therStrongPass" });
    expect(accept.status).toBe(200);
    expect((await api().post("/api/auth/login").send({ email: member.user.email, password: "An0therStrongPass" })).status).toBe(200);
  });

  it("protects the last admin and the acting admin", async () => {
    expect((await api().delete(`/api/staff/${admin.user.id}`).set(admin.auth)).status).toBeGreaterThanOrEqual(400);
    expect((await api().patch(`/api/staff/${admin.user.id}`).set(admin.auth).send({ role: "staff" })).status).toBeGreaterThanOrEqual(400);
    expect((await api().get("/api/auth/me").set(admin.auth)).body.user.role).toBe("admin");
  });

  it("applies role changes immediately and blocks deleted members", async () => {
    const member = await signIn("staff");
    await api().patch(`/api/staff/${member.user.id}`).set(admin.auth).send({ role: "viewer" });
    expect((await api().post("/api/reservations").set(member.auth).send(validReservation())).status).toBe(403);
    expect((await api().delete(`/api/staff/${member.user.id}`).set(admin.auth)).status).toBe(204);
    expect((await api().get("/api/auth/me").set(member.auth)).status).toBe(401);
  });

  it("records audit entries for admins only", async () => {
    await api().post("/api/staff").set(admin.auth).send({ name: "Audit Me", email: "audit@example.com", role: "staff" });
    const logs = await api().get("/api/audit-logs").set(admin.auth);
    expect(logs.status).toBe(200);
    expect(JSON.stringify(logs.body)).not.toContain("inviteToken");
    const staff = await signIn("staff");
    expect((await api().get("/api/audit-logs").set(staff.auth)).status).toBe(403);
  });
});

describe("viewer link", () => {
  let admin: Session;

  beforeEach(async () => {
    await resetDatabase();
    admin = await signIn("admin");
  });

  it("exposes reservations read-only through a revocable token", async () => {
    await api().post("/api/reservations").set(admin.auth).send(validReservation());
    const regenerated = await api().post("/api/viewer-link/regenerate").set(admin.auth);
    expect(regenerated.status).toBe(200);
    const token = regenerated.body.link.token as string;

    const view = await api().get(`/api/viewer/${token}/reservations`);
    expect(view.status).toBe(200);
    expect(view.body.data).toHaveLength(1);
    expect(JSON.stringify(view.body)).not.toContain("createdBy");

    const next = await api().post("/api/viewer-link/regenerate").set(admin.auth);
    expect((await api().get(`/api/viewer/${token}/reservations`)).status).toBe(404);
    expect((await api().get(`/api/viewer/${next.body.link.token}/reservations`)).status).toBe(200);

    expect((await api().delete("/api/viewer-link").set(admin.auth)).status).toBe(204);
    expect((await api().get(`/api/viewer/${next.body.link.token}/reservations`)).status).toBe(404);
  });

  it("restricts link management to admins", async () => {
    const staff = await signIn("staff");
    expect((await api().get("/api/viewer-link").set(staff.auth)).status).toBe(403);
    expect((await api().post("/api/viewer-link/regenerate").set(staff.auth)).status).toBe(403);
  });
});

describe("analytics", () => {
  it("is admin only and returns data for each range", async () => {
    await resetDatabase();
    const admin = await signIn("admin");
    const staff = await signIn("staff");
    for (const range of ["7d", "30d", "year"]) {
      const res = await api().get(`/api/analytics?range=${range}`).set(admin.auth);
      expect(res.status).toBe(200);
      expect(res.body.range).toBe(range);
    }
    expect((await api().get("/api/analytics?range=bogus").set(admin.auth)).status).toBe(400);
    expect((await api().get("/api/analytics").set(staff.auth)).status).toBe(403);
  });

  it("counts completed reservations only", async () => {
    await resetDatabase();
    const admin = await signIn("admin");
    const day = (offset: number) => shiftDate(today(), offset);
    await insertReservation({ date: day(-3), status: "confirmed", basePrice: "150" });
    await insertReservation({ date: day(-4), status: "completed", basePrice: "100", type: "night", entryTime: "11:00 PM", exitTime: "8:00 AM", exitNextDay: true });
    await insertReservation({ date: day(-5), status: "pending" });
    await insertReservation({ date: day(-6), status: "cancelled" });
    await insertReservation({ date: day(-2), status: "noShow" });
    await insertReservation({ date: day(0), status: "confirmed" });
    await insertReservation({ date: day(3), status: "confirmed" });

    const res = await api().get("/api/analytics?range=7d").set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.totalBookings).toBe(2);
    expect(res.body.totalRevenue).toBe(250);
  });
});
