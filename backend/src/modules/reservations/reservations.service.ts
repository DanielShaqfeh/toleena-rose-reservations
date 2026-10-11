import { and, asc, count, desc, eq, gte, ilike, inArray, lt, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db, lockReservations, type Executor, type Transaction } from "../../db/client.js";
import { reservations, users, type ReservationStatus, type ReservationType } from "../../db/schema.js";
import { basePriceCents, suggestedDiscountCents } from "../../domain/pricing.js";
import { partySchedule, type Schedule } from "../../domain/schedule.js";
import { conflict, notFound, unprocessable } from "../../lib/errors.js";
import { centsToNumeric, fromCents, numericToCents, toCents } from "../../lib/money.js";
import { buildRange, todayIso } from "../../lib/time.js";
import { recordAudit, type AuditActor } from "../audit/audit.service.js";
import { loadDiscount, loadPackages, type PackageConfig } from "../settings/settings.service.js";
import { effectiveStatus, isAutoCancelled, toReservationDto, type ReservationDto, type ReservationRow } from "./reservations.mapper.js";
import type { CreateReservationInput, ListQuery, UpdateReservationInput } from "./reservations.schemas.js";

interface Creator {
  id: string;
  name: string;
}

interface Candidate {
  id?: string;
  type: ReservationType;
  date: string;
  startAt: Date;
  endAt: Date;
}

const CLOSED_STATUSES: readonly ReservationStatus[] = ["cancelled", "noShow"];

function requireActivePackage(packages: Map<ReservationType, PackageConfig>, type: ReservationType): PackageConfig {
  const pkg = packages.get(type);
  if (!pkg) throw notFound("PACKAGE_NOT_FOUND", `Package "${type}" is not configured`);
  if (!pkg.active) throw unprocessable("PACKAGE_INACTIVE", "This package is not available for booking");
  return pkg;
}

function scheduleFor(pkg: PackageConfig, partyStart: string | undefined): Schedule {
  if (pkg.type === "party") {
    if (partyStart === undefined) throw unprocessable("PARTY_START_REQUIRED", "Party reservations require a start time");
    return partySchedule(partyStart);
  }
  if (!pkg.entryTime || !pkg.exitTime) throw unprocessable("PACKAGE_WINDOW_MISSING", "This package has no configured times");
  return { entryTime: pkg.entryTime, exitTime: pkg.exitTime, exitNextDay: pkg.exitNextDay };
}

function settleMoney(input: { baseCents: number; additionalCents: number; discountCents: number; paidCents: number }) {
  const gross = input.baseCents + input.additionalCents;
  if (input.discountCents > gross) throw unprocessable("DISCOUNT_EXCEEDS_PRICE", "Discount cannot exceed the price");
  const total = gross - input.discountCents;
  if (input.paidCents > total) throw unprocessable("PAID_EXCEEDS_TOTAL", "Amount paid cannot exceed the total price");
  return total;
}

/**
 * Cancelled reservations free their slot. Everything else blocks any
 * overlapping time range, and a party additionally blocks (and is blocked by)
 * every other booking on the same date.
 */
async function assertNoConflict(tx: Transaction, candidate: Candidate): Promise<void> {
  const sameDayRule =
    candidate.type === "party"
      ? eq(reservations.date, candidate.date)
      : and(eq(reservations.date, candidate.date), eq(reservations.type, "party"));

  const [hit] = await tx
    .select({ id: reservations.id, startAt: reservations.startAt, endAt: reservations.endAt })
    .from(reservations)
    .where(
      and(
        ne(reservations.status, "cancelled"),
        candidate.id ? ne(reservations.id, candidate.id) : undefined,
        or(and(lt(reservations.startAt, candidate.endAt), sql`${reservations.endAt} > ${candidate.startAt}`), sameDayRule),
      ),
    )
    .limit(1);

  if (hit) {
    const overlaps = hit.startAt < candidate.endAt && hit.endAt > candidate.startAt;
    throw conflict("RESERVATION_CONFLICT", "Another reservation already occupies this time", {
      conflictingReservationId: hit.id,
      reason: overlaps ? "overlap" : "party_day",
    });
  }
}

async function nextReservationId(tx: Transaction): Promise<string> {
  const result = await tx.execute(sql`select next_reservation_id() as id`);
  const row = result.rows[0] as { id: string } | undefined;
  if (!row) throw new Error("Failed to allocate reservation id");
  return row.id;
}

async function creatorOf(executor: Executor, userId: string | null): Promise<Creator | null> {
  if (!userId) return null;
  const [user] = await executor.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, userId)).limit(1);
  return user ?? null;
}

async function loadForUpdate(tx: Transaction, id: string): Promise<ReservationRow> {
  const [row] = await tx.select().from(reservations).where(eq(reservations.id, id)).for("update").limit(1);
  if (!row) throw notFound("RESERVATION_NOT_FOUND", "Reservation not found");
  return row;
}

export async function createReservation(input: CreateReservationInput, actor: AuditActor): Promise<ReservationDto> {
  return db.transaction(async (tx) => {
    await lockReservations(tx);
    const today = todayIso();
    if (input.date < today) throw unprocessable("DATE_IN_PAST", "Reservation date cannot be in the past");

    const packages = await loadPackages(tx);
    const discountRule = await loadDiscount(tx);
    const pkg = requireActivePackage(packages, input.type);
    const schedule = scheduleFor(pkg, input.partyStart);
    const { startAt, endAt } = buildRange(input.date, schedule.entryTime, schedule.exitTime, schedule.exitNextDay);

    const baseCents = basePriceCents(input.type, input.date, pkg);
    const discountCents =
      input.discountAmount !== undefined ? toCents(input.discountAmount) : suggestedDiscountCents(input.type, input.date, discountRule);
    const additionalCents = toCents(input.additionalAmount);
    const paidCents = toCents(input.amountPaid);
    settleMoney({ baseCents, additionalCents, discountCents, paidCents });

    await assertNoConflict(tx, { type: input.type, date: input.date, startAt, endAt });

    const id = await nextReservationId(tx);
    const [row] = await tx
      .insert(reservations)
      .values({
        id,
        clientName: input.clientName,
        clientPhone: input.clientPhone,
        type: input.type,
        date: input.date,
        entryTime: schedule.entryTime,
        exitTime: schedule.exitTime,
        exitNextDay: schedule.exitNextDay,
        startAt,
        endAt,
        numberOfPeople: input.numberOfPeople,
        status: input.status,
        basePrice: centsToNumeric(baseCents),
        additionalAmount: centsToNumeric(additionalCents),
        discountAmount: centsToNumeric(discountCents),
        amountPaid: centsToNumeric(paidCents),
        notes: input.notes,
        ticketIssuedDate: today,
        createdBy: actor.userId,
      })
      .returning();
    if (!row) throw new Error("Failed to insert reservation");

    await recordAudit(tx, actor, {
      action: "reservation.created",
      entityType: "reservation",
      entityId: id,
      metadata: { type: input.type, date: input.date, status: input.status },
    });
    return toReservationDto(row, today, await creatorOf(tx, row.createdBy));
  });
}

export async function updateReservation(id: string, patch: UpdateReservationInput, actor: AuditActor): Promise<ReservationDto> {
  return db.transaction(async (tx) => {
    await lockReservations(tx);
    const today = todayIso();
    const row = await loadForUpdate(tx, id);

    const current = effectiveStatus(row, today);
    if (current === "completed" || isAutoCancelled(row, today)) {
      throw conflict("RESERVATION_FINISHED", "Finished reservations cannot be edited");
    }
    if (CLOSED_STATUSES.includes(current)) {
      throw conflict("RESERVATION_CLOSED", "Restore this reservation before editing it");
    }

    const type = patch.type ?? row.type;
    const date = patch.date ?? row.date;
    const typeChanged = type !== row.type;
    const dateChanged = date !== row.date;
    const repriced = typeChanged || dateChanged;

    if (dateChanged && date < today) throw unprocessable("DATE_IN_PAST", "Reservation date cannot be in the past");

    const packages = await loadPackages(tx);
    const discountRule = await loadDiscount(tx);
    const pkg = typeChanged ? requireActivePackage(packages, type) : (packages.get(type) ?? requireActivePackage(packages, type));

    let schedule: Schedule = { entryTime: row.entryTime, exitTime: row.exitTime, exitNextDay: row.exitNextDay };
    if (type === "party") {
      if (patch.partyStart !== undefined) schedule = scheduleFor(pkg, patch.partyStart);
      else if (typeChanged) throw unprocessable("PARTY_START_REQUIRED", "Party reservations require a start time");
    } else {
      if (patch.partyStart !== undefined) throw unprocessable("PARTY_START_NOT_ALLOWED", "Only party reservations have a start time");
      if (typeChanged) schedule = scheduleFor(pkg, undefined);
    }
    const scheduleChanged =
      repriced || schedule.entryTime !== row.entryTime || schedule.exitTime !== row.exitTime || schedule.exitNextDay !== row.exitNextDay;
    const { startAt, endAt } = scheduleChanged
      ? buildRange(date, schedule.entryTime, schedule.exitTime, schedule.exitNextDay)
      : { startAt: row.startAt, endAt: row.endAt };

    const baseCents = repriced ? basePriceCents(type, date, pkg) : numericToCents(row.basePrice);
    const additionalCents = patch.additionalAmount !== undefined ? toCents(patch.additionalAmount) : numericToCents(row.additionalAmount);
    const discountCents =
      patch.discountAmount !== undefined
        ? toCents(patch.discountAmount)
        : repriced
          ? suggestedDiscountCents(type, date, discountRule)
          : numericToCents(row.discountAmount);
    const paidCents = patch.amountPaid !== undefined ? toCents(patch.amountPaid) : numericToCents(row.amountPaid);
    settleMoney({ baseCents, additionalCents, discountCents, paidCents });

    if (scheduleChanged) await assertNoConflict(tx, { id, type, date, startAt, endAt });

    const status = patch.status ?? row.status;
    const closing = CLOSED_STATUSES.includes(status);

    const [updated] = await tx
      .update(reservations)
      .set({
        clientName: patch.clientName ?? row.clientName,
        clientPhone: patch.clientPhone ?? row.clientPhone,
        type,
        date,
        entryTime: schedule.entryTime,
        exitTime: schedule.exitTime,
        exitNextDay: schedule.exitNextDay,
        startAt,
        endAt,
        numberOfPeople: patch.numberOfPeople ?? row.numberOfPeople,
        status,
        previousStatus: closing ? row.status : null,
        basePrice: centsToNumeric(baseCents),
        additionalAmount: centsToNumeric(additionalCents),
        discountAmount: centsToNumeric(discountCents),
        amountPaid: centsToNumeric(paidCents),
        notes: patch.notes ?? row.notes,
        updatedAt: new Date(),
      })
      .where(eq(reservations.id, id))
      .returning();
    if (!updated) throw new Error("Failed to update reservation");

    await recordAudit(tx, actor, {
      action: "reservation.updated",
      entityType: "reservation",
      entityId: id,
      metadata: {
        fields: Object.keys(patch),
        ...(status !== row.status ? { statusFrom: row.status, statusTo: status } : {}),
      },
    });
    return toReservationDto(updated, today, await creatorOf(tx, updated.createdBy));
  });
}

export async function restoreReservation(id: string, actor: AuditActor): Promise<ReservationDto> {
  return db.transaction(async (tx) => {
    await lockReservations(tx);
    const today = todayIso();
    const row = await loadForUpdate(tx, id);
    if (!CLOSED_STATUSES.includes(row.status) || isAutoCancelled(row, today)) {
      throw conflict("RESERVATION_NOT_RESTORABLE", "Only cancelled or no-show reservations can be restored");
    }

    await assertNoConflict(tx, { id, type: row.type, date: row.date, startAt: row.startAt, endAt: row.endAt });

    const target: ReservationStatus = row.previousStatus === "pending" ? "pending" : "confirmed";
    const [updated] = await tx
      .update(reservations)
      .set({ status: target, previousStatus: null, updatedAt: new Date() })
      .where(eq(reservations.id, id))
      .returning();
    if (!updated) throw new Error("Failed to restore reservation");

    await recordAudit(tx, actor, {
      action: "reservation.restored",
      entityType: "reservation",
      entityId: id,
      metadata: { statusFrom: row.status, statusTo: target },
    });
    return toReservationDto(updated, today, await creatorOf(tx, updated.createdBy));
  });
}

export async function deleteReservation(id: string, actor: AuditActor): Promise<void> {
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(reservations)
      .where(eq(reservations.id, id))
      .returning({ id: reservations.id, clientName: reservations.clientName, date: reservations.date });
    if (!deleted) throw notFound("RESERVATION_NOT_FOUND", "Reservation not found");
    await recordAudit(tx, actor, {
      action: "reservation.deleted",
      entityType: "reservation",
      entityId: id,
      metadata: { clientName: deleted.clientName, date: deleted.date },
    });
  });
}

export async function getReservation(id: string): Promise<ReservationDto> {
  const today = todayIso();
  const [found] = await db
    .select({ reservation: reservations, creatorId: users.id, creatorName: users.name })
    .from(reservations)
    .leftJoin(users, eq(users.id, reservations.createdBy))
    .where(eq(reservations.id, id))
    .limit(1);
  if (!found) throw notFound("RESERVATION_NOT_FOUND", "Reservation not found");
  return toReservationDto(found.reservation, today, found.creatorId ? { id: found.creatorId, name: found.creatorName ?? "" } : null);
}

function scopeCondition(scope: ListQuery["scope"], today: string): SQL | undefined {
  const upcoming = and(inArray(reservations.status, ["pending", "confirmed"]), gte(reservations.date, today));
  const finished = or(
    inArray(reservations.status, ["completed", "cancelled", "noShow"]),
    and(inArray(reservations.status, ["pending", "confirmed"]), lt(reservations.date, today)),
  );
  if (scope === "current") return upcoming;
  if (scope === "finished") return finished;
  return undefined;
}

function statusCondition(status: ReservationStatus | undefined, today: string): SQL | undefined {
  if (!status) return undefined;
  if (status === "confirmed" || status === "pending") return and(eq(reservations.status, status), gte(reservations.date, today));
  if (status === "completed") {
    return or(eq(reservations.status, "completed"), and(eq(reservations.status, "confirmed"), lt(reservations.date, today)));
  }
  if (status === "cancelled") {
    return or(eq(reservations.status, "cancelled"), and(eq(reservations.status, "pending"), lt(reservations.date, today)));
  }
  return eq(reservations.status, status);
}

export interface ReservationPage {
  data: ReservationDto[];
  page: number;
  pageSize: number;
  total: number;
}

export async function listReservations(query: ListQuery, options: { includeCreator: boolean }): Promise<ReservationPage> {
  const today = todayIso();
  const where = and(
    scopeCondition(query.scope, today),
    statusCondition(query.status, today),
    query.type ? eq(reservations.type, query.type) : undefined,
    query.from ? gte(reservations.date, query.from) : undefined,
    query.to ? lte(reservations.date, query.to) : undefined,
    query.search
      ? or(
          ilike(reservations.clientName, `%${query.search}%`),
          ilike(reservations.id, `%${query.search}%`),
          ilike(reservations.clientPhone, `%${query.search}%`),
        )
      : undefined,
  );

  const orderBy =
    query.scope === "finished"
      ? [desc(reservations.date), desc(reservations.id)]
      : [asc(sql`abs(${reservations.date} - ${today}::date)`), asc(reservations.startAt), asc(reservations.id)];

  const [rows, [total]] = await Promise.all([
    db
      .select({ reservation: reservations, creatorId: users.id, creatorName: users.name })
      .from(reservations)
      .leftJoin(users, eq(users.id, reservations.createdBy))
      .where(where)
      .orderBy(...orderBy)
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize),
    db.select({ value: count() }).from(reservations).where(where),
  ]);

  return {
    data: rows.map((row) =>
      toReservationDto(
        row.reservation,
        today,
        options.includeCreator ? (row.creatorId ? { id: row.creatorId, name: row.creatorName ?? "" } : null) : undefined,
      ),
    ),
    page: query.page,
    pageSize: query.pageSize,
    total: total?.value ?? 0,
  };
}

export async function quoteReservation(input: { type: ReservationType; date: string; partyStart?: string | undefined }) {
  const packages = await loadPackages(db);
  const discountRule = await loadDiscount(db);
  const pkg = requireActivePackage(packages, input.type);
  const schedule = scheduleFor(pkg, input.partyStart);
  return {
    basePrice: fromCents(basePriceCents(input.type, input.date, pkg)),
    suggestedDiscount: fromCents(suggestedDiscountCents(input.type, input.date, discountRule)),
    entryTime: schedule.entryTime,
    exitTime: schedule.exitTime,
    exitNextDay: schedule.exitNextDay,
  };
}
