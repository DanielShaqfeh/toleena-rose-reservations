import type { ReservationType } from "../types/reservation";

export interface TimeInfo {
  entryTime: string;
  exitTime: string;
  exitNextDay: boolean;
}

export type Period = "AM" | "PM";

export interface PartyStart {
  hour: number;
  minute: number;
  period: Period;
}

export type TimeWindowSettings = Record<Exclude<ReservationType, "party">, TimeInfo>;

export const PARTY_DURATION_HOURS = 5;

// Every valid party start hour, in order — 11 AM is the only AM hour, every
// hour after it is PM.
export const PARTY_HOURS = [11, 12, 1, 2, 3, 4, 5, 6];

export const PARTY_DEFAULT_START: PartyStart = { hour: 12, minute: 0, period: "PM" };

/** The period implied by an hour in PARTY_HOURS — only 11 is ever AM. */
export function periodForPartyHour(hour: number): Period {
  return hour === 11 ? "AM" : "PM";
}

/**
 * Snaps a start time onto the resort's valid party window — 11 AM through
 * 6 PM — so a picker control can never land on an invalid combination. Any
 * later than 6 PM and the fixed 5-hour duration would push the exit time
 * past midnight. AM only has one valid hour (11); 6 PM is the last PM slot
 * and only supports :00 (not any other minute).
 */
export function clampPartyStart(next: PartyStart): PartyStart {
  if (next.period === "AM") return { hour: 11, minute: next.minute, period: "AM" };
  if (next.hour === 6) return { hour: 6, minute: 0, period: "PM" };
  return next;
}

export function formatTime(hour12: number, minute: number, period: Period): string {
  return `${hour12}:${minute.toString().padStart(2, "0")} ${period}`;
}

function to24Hour(hour12: number, period: Period): number {
  if (period === "AM") return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

/** Computes a party's exit time (and whether it lands the next day) from its start time and the fixed 5-hour duration. */
export function calculatePartyExit(start: PartyStart): TimeInfo {
  const startHour24 = to24Hour(start.hour, start.period);
  const totalMinutes = (startHour24 * 60 + start.minute) + PARTY_DURATION_HOURS * 60;
  const exitNextDay = totalMinutes >= 24 * 60;
  const normalizedMinutes = totalMinutes % (24 * 60);
  const exitHour24 = Math.floor(normalizedMinutes / 60);
  const exitMinute = normalizedMinutes % 60;
  const exitPeriod: Period = exitHour24 >= 12 ? "PM" : "AM";
  let exitHour12 = exitHour24 % 12;
  if (exitHour12 === 0) exitHour12 = 12;

  return {
    entryTime: formatTime(start.hour, start.minute, start.period),
    exitTime: formatTime(exitHour12, exitMinute, exitPeriod),
    exitNextDay,
  };
}

/** Splits "H:MM AM/PM" into its clock text and the full-word Arabic period
 * (صباحًا/مساءً), for display contexts that render them as two separate
 * elements laid out with flexbox — sidesteps relying on the bidi algorithm
 * to position mixed Arabic/Latin text, which doesn't reliably put each part
 * where you'd expect. Returns null if `time` isn't in the expected format. */
export function splitTimeLocalized(time: string): { clock: string; period: string } | null {
  const match = time.match(/^(\d{1,2}:\d{2}) (AM|PM)$/);
  if (!match) return null;
  const [, clock, meridiem] = match;
  return { clock, period: meridiem === "AM" ? "صباحًا" : "مساءً" };
}

/** Parses a "H:MM AM/PM" string back into hour/minute/period, for prefilling the party start-time dropdowns when editing an existing reservation. */
export function parsePartyStart(time: string): PartyStart {
  const match = time.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
  if (!match) return PARTY_DEFAULT_START;
  return { hour: Number(match[1]), minute: Number(match[2]), period: match[3] as Period };
}

/**
 * The full entry/exit/next-day info for a reservation, given its type and
 * (for party only) chosen start time. Pass the live `timeWindows` table from
 * SettingsContext.
 */
export function getTimeInfo(type: ReservationType, partyStart: PartyStart | undefined, windows: TimeWindowSettings): TimeInfo {
  if (type === "party") return calculatePartyExit(partyStart ?? PARTY_DEFAULT_START);
  return windows[type];
}

/** Parses a "H:MM AM/PM" string into hour/minute/period — a neutrally-named
 * alias of parsePartyStart for non-party time-of-day values (e.g. the
 * admin-editable entry/exit times in الإعدادات). */
export function parseTimeOfDay(time: string): PartyStart {
  return parsePartyStart(time);
}
