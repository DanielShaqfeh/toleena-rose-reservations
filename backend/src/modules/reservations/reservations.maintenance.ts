import { and, eq, lt } from "drizzle-orm";
import { db } from "../../db/client.js";
import { reservations } from "../../db/schema.js";
import { logger } from "../../lib/logger.js";
import { todayIso } from "../../lib/time.js";

/**
 * Writes the outcome of past reservations into the database: confirmed ones
 * become completed, pending ones (never confirmed) become cancelled and are
 * marked as closed by the system so they cannot be restored. Safe to run any
 * number of times, from any number of instances.
 */
export async function closePastReservations(): Promise<{ completed: number; cancelled: number }> {
  const today = todayIso();
  const now = new Date();

  const completed = await db
    .update(reservations)
    .set({ status: "completed", updatedAt: now })
    .where(and(eq(reservations.status, "confirmed"), lt(reservations.date, today)))
    .returning({ id: reservations.id });

  const cancelled = await db
    .update(reservations)
    .set({ status: "cancelled", closedAutomatically: true, previousStatus: null, updatedAt: now })
    .where(and(eq(reservations.status, "pending"), lt(reservations.date, today)))
    .returning({ id: reservations.id });

  if (completed.length > 0 || cancelled.length > 0) {
    logger.info({ completed: completed.length, cancelled: cancelled.length }, "Closed past reservations");
  }
  return { completed: completed.length, cancelled: cancelled.length };
}
