import { unprocessable } from "../lib/errors.js";
import { formatClock, parseClock } from "../lib/time.js";

export const PARTY_DURATION_MINUTES = 5 * 60;
const PARTY_EARLIEST_START = 11 * 60;
const PARTY_LATEST_START = 18 * 60;

export interface Schedule {
  entryTime: string;
  exitTime: string;
  exitNextDay: boolean;
}

/** Parties start between 11:00 AM and 6:00 PM and always run five hours. */
export function partySchedule(partyStart: string): Schedule {
  const start = parseClock(partyStart);
  if (start < PARTY_EARLIEST_START || start > PARTY_LATEST_START) {
    throw unprocessable("INVALID_PARTY_START", "Party start time must be between 11:00 AM and 6:00 PM");
  }
  return { entryTime: partyStart, exitTime: formatClock(start + PARTY_DURATION_MINUTES), exitNextDay: false };
}
