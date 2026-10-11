import { and, eq, gte, lt, lte, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../db/client.js";
import { reservations, type ReservationType } from "../../db/schema.js";
import { addDaysIso, saturdayFirstIndex, todayIso } from "../../lib/time.js";

export const analyticsQuerySchema = z.object({ range: z.enum(["7d", "30d", "year"]).default("30d") });
export type AnalyticsRange = z.infer<typeof analyticsQuerySchema>["range"];

const RANGE_DAYS: Record<AnalyticsRange, number> = { "7d": 7, "30d": 30, year: 365 };
const BREAKDOWN_TYPES: readonly ReservationType[] = ["morning", "night", "fullDay"];

const percentChange = (current: number, previous: number): number =>
  previous === 0 ? (current === 0 ? 0 : 100) : Math.round(((current - previous) / previous) * 100);

interface Row {
  date: string;
  type: ReservationType;
  totalCents: number;
}

/**
 * Only completed reservations count: confirmed bookings whose date has passed.
 * Pending, cancelled and no-show bookings, and anything today or later, are
 * excluded everywhere. Periods therefore end yesterday. Occupancy is the share
 * of days in the period with at least one completed booking.
 */
export async function getAnalytics(range: AnalyticsRange) {
  const days = RANGE_DAYS[range];
  const today = todayIso();
  const periodEnd = addDaysIso(today, -1);
  const currentStart = addDaysIso(periodEnd, -(days - 1));
  const previousEnd = addDaysIso(currentStart, -1);
  const previousStart = addDaysIso(previousEnd, -(days - 1));

  const rows: Row[] = (
    await db
      .select({
        date: reservations.date,
        type: reservations.type,
        base: reservations.basePrice,
        additional: reservations.additionalAmount,
        discount: reservations.discountAmount,
      })
      .from(reservations)
      .where(
        and(
          or(eq(reservations.status, "completed"), and(eq(reservations.status, "confirmed"), lt(reservations.date, today))),
          gte(reservations.date, previousStart),
          lte(reservations.date, periodEnd),
        ),
      )
  ).map((row) => ({
    date: row.date,
    type: row.type,
    totalCents: Math.max(
      Math.round(Number(row.base) * 100) + Math.round(Number(row.additional) * 100) - Math.round(Number(row.discount) * 100),
      0,
    ),
  }));

  const current = rows.filter((row) => row.date >= currentStart && row.date <= periodEnd);
  const previous = rows.filter((row) => row.date >= previousStart && row.date <= previousEnd);

  const occupancyOf = (set: Row[]) => Math.round((new Set(set.map((row) => row.date)).size / days) * 100);
  const revenueOf = (set: Row[]) => set.reduce((sum, row) => sum + row.totalCents, 0) / 100;

  const totalBookings = current.length;
  const totalRevenue = revenueOf(current);
  const occupancy = occupancyOf(current);

  const occupiedDates = new Set(current.map((row) => row.date));
  const totals = Array<number>(7).fill(0);
  const occupied = Array<number>(7).fill(0);
  for (let offset = 0; offset < days; offset++) {
    const date = addDaysIso(periodEnd, -offset);
    const index = saturdayFirstIndex(date);
    totals[index] = (totals[index] ?? 0) + 1;
    if (occupiedDates.has(date)) occupied[index] = (occupied[index] ?? 0) + 1;
  }

  const breakdownRows = current.filter((row) => BREAKDOWN_TYPES.includes(row.type));
  const breakdownTotal = breakdownRows.length;

  return {
    range,
    days,
    totalBookings,
    totalRevenue,
    occupancy,
    bookingsChange: percentChange(totalBookings, previous.length),
    revenueChange: percentChange(totalRevenue, revenueOf(previous)),
    occupancyChange: percentChange(occupancy, occupancyOf(previous)),
    weekdayOccupancy: totals.map((total, index) => ({
      weekday: index,
      value: total > 0 ? Math.round(((occupied[index] ?? 0) / total) * 100) : 0,
    })),
    typeBreakdown: {
      total: breakdownTotal,
      items: BREAKDOWN_TYPES.map((type) => {
        const typeCount = breakdownRows.filter((row) => row.type === type).length;
        return { type, count: typeCount, percentage: breakdownTotal > 0 ? Math.round((typeCount / breakdownTotal) * 100) : 0 };
      }),
    },
  };
}
