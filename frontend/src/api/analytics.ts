import type { ReservationType } from "../types/reservation";
import { request } from "./client";

export type AnalyticsRange = "7d" | "30d" | "year";

export interface Analytics {
  range: AnalyticsRange;
  totalBookings: number;
  totalRevenue: number;
  occupancy: number;
  bookingsChange: number;
  revenueChange: number;
  occupancyChange: number;
  /** Saturday-first: weekday 0 is Saturday, 6 is Friday. */
  weekdayOccupancy: { weekday: number; value: number }[];
  typeBreakdown: {
    total: number;
    items: { type: ReservationType; count: number; percentage: number }[];
  };
}

export function fetchAnalytics(range: AnalyticsRange): Promise<Analytics> {
  return request<Analytics>("/analytics", { query: { range } });
}
