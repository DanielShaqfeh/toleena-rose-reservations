import type { reservations, ReservationStatus } from "../../db/schema.js";
import { fromCents, numericToCents } from "../../lib/money.js";

export type ReservationRow = typeof reservations.$inferSelect;

export interface ReservationDto {
  id: string;
  clientName: string;
  clientPhone: string;
  type: ReservationRow["type"];
  date: string;
  entryTime: string;
  exitTime: string;
  exitNextDay: boolean;
  numberOfPeople: number;
  status: ReservationStatus;
  previousStatus?: ReservationStatus;
  /** True when a pending reservation was cancelled automatically because its date passed. */
  autoCancelled?: boolean;
  basePrice: number;
  additionalAmount: number;
  priceBeforeDiscount: number;
  discountAmount: number;
  totalPrice: number;
  amountPaid: number;
  remainingAmount: number;
  notes: string;
  ticketIssuedDate: string;
  createdBy?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Once a reservation's date has passed, a confirmed one is shown as completed and a
 * pending one as cancelled (it was never confirmed). Nothing is written to the database.
 */
export function effectiveStatus(row: Pick<ReservationRow, "status" | "date">, today: string): ReservationStatus {
  if (row.date >= today) return row.status;
  if (row.status === "confirmed") return "completed";
  if (row.status === "pending") return "cancelled";
  return row.status;
}

/** A pending reservation whose date passed: cancelled by the system, not by staff. */
export function isAutoCancelled(row: Pick<ReservationRow, "status" | "date" | "closedAutomatically">, today: string): boolean {
  return row.closedAutomatically && row.status === "cancelled" ? true : row.status === "pending" && row.date < today;
}

export function toReservationDto(
  row: ReservationRow,
  today: string,
  creator?: { id: string; name: string } | null,
): ReservationDto {
  const base = numericToCents(row.basePrice);
  const additional = numericToCents(row.additionalAmount);
  const discount = numericToCents(row.discountAmount);
  const paid = numericToCents(row.amountPaid);
  const gross = base + additional;
  const total = Math.max(gross - discount, 0);

  return {
    id: row.id,
    clientName: row.clientName,
    clientPhone: row.clientPhone,
    type: row.type,
    date: row.date,
    entryTime: row.entryTime,
    exitTime: row.exitTime,
    exitNextDay: row.exitNextDay,
    numberOfPeople: row.numberOfPeople,
    status: effectiveStatus(row, today),
    ...(row.previousStatus ? { previousStatus: row.previousStatus } : {}),
    ...(isAutoCancelled(row, today) ? { autoCancelled: true } : {}),
    basePrice: fromCents(base),
    additionalAmount: fromCents(additional),
    priceBeforeDiscount: fromCents(gross),
    discountAmount: fromCents(discount),
    totalPrice: fromCents(total),
    amountPaid: fromCents(paid),
    remainingAmount: fromCents(total - paid),
    notes: row.notes,
    ticketIssuedDate: row.ticketIssuedDate,
    ...(creator !== undefined ? { createdBy: creator } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
