import type { ReservationType } from "../db/schema.js";
import { isoWeekday } from "../lib/time.js";

export interface PriceList {
  regularCents: number;
  weekendCents: number;
}

export interface DiscountRule {
  months: number[];
  amountCents: number;
}

/**
 * Weekend pricing runs from Thursday night to Saturday morning. Full-day
 * stays follow the rule of the morning they start on.
 */
export function isWeekendPricing(type: ReservationType, date: string): boolean {
  if (type === "party" || type === "eidAdha") return false;
  const weekday = isoWeekday(date);
  if (weekday === 5) return true;
  if (weekday === 4) return type === "night";
  if (weekday === 6) return type === "morning" || type === "fullDay";
  return false;
}

export function basePriceCents(type: ReservationType, date: string, prices: PriceList): number {
  return isWeekendPricing(type, date) ? prices.weekendCents : prices.regularCents;
}

export function suggestedDiscountCents(type: ReservationType, date: string, rule: DiscountRule): number {
  if (type === "party" || type === "eidAdha") return 0;
  const month = Number(date.slice(5, 7));
  return rule.months.includes(month) ? rule.amountCents : 0;
}
