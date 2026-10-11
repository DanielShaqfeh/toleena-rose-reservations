import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client.js";
import { reservations } from "../src/db/schema.js";
import { closePastReservations } from "../src/modules/reservations/reservations.maintenance.js";
import { api, insertReservation, nextWeekday, resetDatabase, shiftDate, signIn, today, validReservation, type Session } from "./helpers.js";

describe("reservations", () => {
  let admin: Session;
  let staff: Session;
  let viewer: Session;

  beforeEach(async () => {
    await resetDatabase();
    admin = await signIn("admin");
    staff = await signIn("staff");
    viewer = await signIn("viewer");
  });

  const create = (body: Record<string, unknown>, session = staff) => api().post("/api/reservations").set(session.auth).send(body);

  it("creates a reservation with computed pricing and sequential ids", async () => {
    const res = await create(validReservation());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      id: "RSV-0001",
      type: "morning",
      entryTime: "11:00 AM",
      exitTime: "8:00 PM",
      exitNextDay: false,
      status: "confirmed",
    });
    expect(res.body.totalPrice).toBe(res.body.priceBeforeDiscount - res.body.discountAmount + res.body.additionalAmount);
    const second = await create(validReservation({ type: "night" }));
    expect(second.body.id).toBe("RSV-0002");
  });

  it("applies weekend price and the seasonal discount", async () => {
    const regular = await create(validReservation({ date: nextWeekday(2, 3, [4, 5, 9, 10]) }));
    const weekend = await create(validReservation({ date: nextWeekday(5, 3, [4, 5, 9, 10]) }));
    expect(weekend.body.priceBeforeDiscount).toBeGreaterThan(regular.body.priceBeforeDiscount);
    expect(regular.body.discountAmount).toBe(0);

    const discounted = await api().post("/api/reservations/quote").set(staff.auth).send({ type: "morning", date: "2027-05-04" });
    expect(discounted.status).toBe(200);
    expect(JSON.stringify(discounted.body)).toContain("30");
  });

  it("blocks overlapping reservations with 409", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    expect((await create(validReservation({ date }))).status).toBe(201);
    const conflict = await create(validReservation({ date, type: "fullDay" }));
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("RESERVATION_CONFLICT");
  });

  it("allows back-to-back morning and night on the same day", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    expect((await create(validReservation({ date }))).status).toBe(201);
    expect((await create(validReservation({ date, type: "night" }))).status).toBe(201);
  });

  it("allows a booking right after an overnight stay ends", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    expect((await create(validReservation({ date, type: "fullDay" }))).status).toBe(201);
    expect((await create(validReservation({ date: shiftDate(date, 1) }))).status).toBe(201);
  });

  it("lets a cancelled reservation free its slot", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    const first = await create(validReservation({ date }));
    await api().patch(`/api/reservations/${first.body.id}`).set(staff.auth).send({ status: "cancelled" });
    expect((await create(validReservation({ date }))).status).toBe(201);
  });

  it("makes a party block the whole day, and be blocked by any booking", async () => {
    const date = nextWeekday(3, 3, [4, 5, 9, 10]);
    const party = await create(validReservation({ date, type: "party", partyStart: "12:00 PM" }));
    expect(party.status).toBe(201);
    expect(party.body.exitTime).toBe("5:00 PM");
    expect((await create(validReservation({ date, type: "night" }))).status).toBe(409);

    const other = nextWeekday(4, 3, [4, 5, 9, 10]);
    await create(validReservation({ date: other, type: "night" }));
    expect((await create(validReservation({ date: other, type: "party", partyStart: "12:00 PM" }))).status).toBe(409);
  });

  it("validates the party start window", async () => {
    const date = nextWeekday(3, 3, [4, 5, 9, 10]);
    expect((await create(validReservation({ date, type: "party", partyStart: "10:00 AM" }))).status).toBe(422);
    expect((await create(validReservation({ date, type: "party", partyStart: "7:00 PM" }))).status).toBe(422);
    expect((await create(validReservation({ date, type: "party" }))).status).toBe(400);
  });

  it("rejects invalid input and unknown fields", async () => {
    expect((await create(validReservation({ numberOfPeople: 0 }))).status).toBe(400);
    expect((await create(validReservation({ date: "2026-02-30" }))).status).toBe(400);
    expect((await create(validReservation({ totalPrice: 1 }))).status).toBe(400);
    expect((await create(validReservation({ status: "completed" }))).status).toBe(400);
  });

  it("rejects bookings in the past", async () => {
    const res = await create(validReservation({ date: shiftDate(today(), -2) }));
    expect(res.status).toBe(422);
  });

  it("updates fields and recomputes the remaining amount", async () => {
    const created = await create(validReservation());
    const res = await api().patch(`/api/reservations/${created.body.id}`).set(staff.auth).send({ amountPaid: 50, notes: "paid deposit" });
    expect(res.status).toBe(200);
    expect(res.body.amountPaid).toBe(50);
    expect(res.body.remainingAmount).toBe(res.body.totalPrice - 50);
    expect(res.body.notes).toBe("paid deposit");
  });

  it("re-checks conflicts when a reservation is moved", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    const other = shiftDate(date, 7);
    await create(validReservation({ date }));
    const second = await create(validReservation({ date: other }));
    const res = await api().patch(`/api/reservations/${second.body.id}`).set(staff.auth).send({ date });
    expect(res.status).toBe(409);
  });

  it("remembers the previous status on cancel and restores it", async () => {
    const created = await create(validReservation({ status: "pending" }));
    const cancelled = await api().patch(`/api/reservations/${created.body.id}`).set(staff.auth).send({ status: "cancelled" });
    expect(cancelled.body.previousStatus).toBe("pending");
    const restored = await api().post(`/api/reservations/${created.body.id}/restore`).set(staff.auth);
    expect(restored.status).toBe(200);
    expect(restored.body.status).toBe("pending");
  });

  it("refuses to restore into a conflicting slot", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    const first = await create(validReservation({ date }));
    await api().patch(`/api/reservations/${first.body.id}`).set(staff.auth).send({ status: "cancelled" });
    await create(validReservation({ date }));
    const res = await api().post(`/api/reservations/${first.body.id}/restore`).set(staff.auth);
    expect(res.status).toBe(409);
  });

  it("refuses to restore a reservation that is not closed", async () => {
    const created = await create(validReservation());
    expect((await api().post(`/api/reservations/${created.body.id}/restore`).set(staff.auth)).status).toBe(409);
  });

  it("derives completed for past confirmed reservations and lists them as finished", async () => {
    const id = await insertReservation({ date: shiftDate(today(), -5) });
    const finished = await api().get("/api/reservations?scope=finished").set(staff.auth);
    expect(finished.body.data.map((r: { id: string }) => r.id)).toContain(id);
    expect(finished.body.data.find((r: { id: string }) => r.id === id).status).toBe("completed");
    const current = await api().get("/api/reservations?scope=current").set(staff.auth);
    expect(current.body.data.map((r: { id: string }) => r.id)).not.toContain(id);
  });

  it("shows a pending reservation whose date has passed as automatically cancelled", async () => {
    const id = await insertReservation({ date: shiftDate(today(), -3), status: "pending" });

    const finished = await api().get("/api/reservations?scope=finished").set(staff.auth);
    const found = finished.body.data.find((r: { id: string }) => r.id === id);
    expect(found.status).toBe("cancelled");
    expect(found.autoCancelled).toBe(true);

    const current = await api().get("/api/reservations?scope=current").set(staff.auth);
    expect(current.body.data.map((r: { id: string }) => r.id)).not.toContain(id);

    const cancelledOnly = await api().get("/api/reservations?scope=finished&status=cancelled").set(staff.auth);
    expect(cancelledOnly.body.data.map((r: { id: string }) => r.id)).toContain(id);

    expect((await api().patch(`/api/reservations/${id}`).set(staff.auth).send({ notes: "x" })).status).toBe(409);
    expect((await api().post(`/api/reservations/${id}/restore`).set(staff.auth)).status).toBe(409);
  });

  it("saves the outcome of past reservations in the database", async () => {
    const day = (offset: number) => shiftDate(today(), offset);
    const pastConfirmed = await insertReservation({ date: day(-3), status: "confirmed" });
    const pastPending = await insertReservation({ date: day(-4), status: "pending" });
    const pastNoShow = await insertReservation({ date: day(-5), status: "noShow" });
    const todayConfirmed = await insertReservation({ date: day(0), status: "confirmed" });
    const futurePending = await insertReservation({ date: day(2), status: "pending" });

    expect(await closePastReservations()).toEqual({ completed: 1, cancelled: 1 });
    expect(await closePastReservations()).toEqual({ completed: 0, cancelled: 0 });

    const statusOf = async (id: string) => (await db.select().from(reservations).where(eq(reservations.id, id)))[0]!;
    expect((await statusOf(pastConfirmed)).status).toBe("completed");
    expect((await statusOf(pastPending)).status).toBe("cancelled");
    expect((await statusOf(pastPending)).closedAutomatically).toBe(true);
    expect((await statusOf(pastNoShow)).status).toBe("noShow");
    expect((await statusOf(todayConfirmed)).status).toBe("confirmed");
    expect((await statusOf(futurePending)).status).toBe("pending");

    const dto = await api().get(`/api/reservations/${pastPending}`).set(staff.auth);
    expect(dto.body.status).toBe("cancelled");
    expect(dto.body.autoCancelled).toBe(true);
    expect((await api().post(`/api/reservations/${pastPending}/restore`).set(staff.auth)).status).toBe(409);
    expect((await api().patch(`/api/reservations/${pastPending}`).set(staff.auth).send({ notes: "x" })).status).toBe(409);
  });

  it("filters and searches, treating LIKE wildcards literally", async () => {
    await create(validReservation({ clientName: "Ahmad" }));
    await create(validReservation({ clientName: "100% Fun", date: nextWeekday(3, 3, [4, 5, 9, 10]) }));
    const byName = await api().get("/api/reservations?search=ahm").set(staff.auth);
    expect(byName.body.data).toHaveLength(1);
    const wildcard = await api().get("/api/reservations?search=%25").set(staff.auth);
    expect(wildcard.body.data).toHaveLength(1);
    expect((await api().get("/api/reservations?pageSize=1000").set(staff.auth)).status).toBe(400);
  });

  it("pages, filters by type, status and date range, and searches phone numbers", async () => {
    const base = nextWeekday(2, 3, [4, 5, 9, 10]);
    for (let i = 0; i < 5; i++) {
      await create(validReservation({ date: shiftDate(base, i * 7), clientPhone: i === 3 ? "+962 78 999 0000" : "+962 79 123 4567" }));
    }
    await create(validReservation({ date: shiftDate(base, 1), type: "night", status: "pending" }));

    const page1 = await api().get("/api/reservations?pageSize=4&page=1").set(staff.auth);
    const page2 = await api().get("/api/reservations?pageSize=4&page=2").set(staff.auth);
    expect(page1.body.total).toBe(6);
    expect(page1.body.data).toHaveLength(4);
    expect(page2.body.data).toHaveLength(2);
    const ids = [...page1.body.data, ...page2.body.data].map((r: { id: string }) => r.id);
    expect(new Set(ids).size).toBe(6);

    expect((await api().get("/api/reservations?type=night").set(staff.auth)).body.total).toBe(1);
    expect((await api().get("/api/reservations?status=pending").set(staff.auth)).body.total).toBe(1);
    expect((await api().get(`/api/reservations?from=${base}&to=${shiftDate(base, 7)}`).set(staff.auth)).body.total).toBe(3);
    expect((await api().get("/api/reservations?search=999").set(staff.auth)).body.total).toBe(1);
  });

  it("returns 404 for missing reservations and 400 for malformed ids", async () => {
    expect((await api().get("/api/reservations/RSV-9999").set(staff.auth)).status).toBe(404);
    expect((await api().get("/api/reservations/abc").set(staff.auth)).status).toBe(400);
  });

  it("enforces role permissions", async () => {
    const created = await create(validReservation());
    const id = created.body.id as string;

    expect((await create(validReservation(), viewer)).status).toBe(403);
    expect((await api().patch(`/api/reservations/${id}`).set(viewer.auth).send({ notes: "x" })).status).toBe(403);
    expect((await api().get("/api/reservations").set(viewer.auth)).status).toBe(200);

    expect((await api().delete(`/api/reservations/${id}`).set(viewer.auth)).status).toBe(403);
    expect((await api().delete(`/api/reservations/${id}`).set(staff.auth)).status).toBe(204);
    expect((await api().get(`/api/reservations/${id}`).set(admin.auth)).status).toBe(404);
    expect((await api().get("/api/reservations")).status).toBe(401);
  });

  it("serializes concurrent bookings of the same slot", async () => {
    const date = nextWeekday(2, 3, [4, 5, 9, 10]);
    const results = await Promise.all(Array.from({ length: 6 }, () => create(validReservation({ date }))));
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(5);
  });
});
