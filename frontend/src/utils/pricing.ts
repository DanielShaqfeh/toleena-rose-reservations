import type { ReservationType } from "../types/reservation";
import type { DiscountSettings, PricingSettings } from "../types/settings";

// Weekend window is Thursday evening through Saturday evening, but only
// specific periods count as "weekend" within it: Thursday's night period,
// every period on Friday, and Saturday's morning period.
function isWeekendPricing(type: ReservationType, dateStr: string): boolean {
  if (type === "party" || type === "eidAdha") return false;
  const weekday = new Date(`${dateStr}T00:00:00`).getDay(); // 0=Sun ... 6=Sat
  if (weekday === 5) return true; // Friday — every period
  if (weekday === 4 && type === "night") return true; // Thursday — night only
  if (weekday === 6 && (type === "morning" || type === "fullDay")) return true; // Saturday — morning and full-day
  return false;
}

/**
 * The admin-set price for a reservation type on a given date — not something
 * staff type in by hand. Pass the live price list from SettingsContext.
 */
export function calculateBasePrice(
  type: ReservationType,
  dateStr: string,
  pricing: PricingSettings,
): number {
  const table = pricing[type];
  return isWeekendPricing(type, dateStr) ? table.weekend : table.regular;
}

/**
 * The standing seasonal discount — a starting suggestion, still editable per
 * reservation. Only applies to the regular morning/night/full-day bookings;
 * Eid al-Adha and private parties are their own fixed-price categories.
 */
export function calculateDiscount(
  type: ReservationType,
  dateStr: string,
  discount: DiscountSettings,
): number {
  if (type === "eidAdha" || type === "party") return 0;
  const month = new Date(`${dateStr}T00:00:00`).getMonth() + 1;
  return discount.months.includes(month) ? discount.amount : 0;
}
