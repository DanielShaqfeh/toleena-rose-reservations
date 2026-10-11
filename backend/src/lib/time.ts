import { DateTime } from "luxon";
import { env } from "../config/env.js";

export const CLOCK_PATTERN = /^(1[0-2]|[1-9]):([0-5]\d) (AM|PM)$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = DateTime.fromISO(value, { zone: "utc" });
  return parsed.isValid && parsed.toISODate() === value;
}

export function todayIso(now: Date = new Date()): string {
  return DateTime.fromJSDate(now, { zone: env.APP_TIMEZONE }).toISODate() as string;
}

export function addDaysIso(date: string, days: number): string {
  return DateTime.fromISO(date, { zone: "utc" }).plus({ days }).toISODate() as string;
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: string): number {
  return DateTime.fromISO(date, { zone: "utc" }).weekday;
}

/** Index in a Saturday-first week: Saturday = 0 ... Friday = 6. */
export function saturdayFirstIndex(date: string): number {
  return (isoWeekday(date) % 7 + 1) % 7;
}

export function parseClock(value: string): number {
  const match = CLOCK_PATTERN.exec(value);
  if (!match) throw new Error(`Invalid clock value: ${value}`);
  const hour = Number(match[1]) % 12;
  const minute = Number(match[2]);
  return (hour + (match[3] === "PM" ? 12 : 0)) * 60 + minute;
}

export function formatClock(minutesFromMidnight: number): string {
  const normalized = ((minutesFromMidnight % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export interface ResolvedWindow {
  exitNextDay: boolean;
  durationMinutes: number;
}

/**
 * Works out whether an exit time falls on the following day. "12:00 AM" is
 * treated as the end of the booking day itself (midnight), anything else that
 * is not later than the entry time rolls over to the next day.
 */
export function resolveWindow(entryTime: string, exitTime: string): ResolvedWindow {
  const entry = parseClock(entryTime);
  const exit = parseClock(exitTime);
  if (exit === 0) return { exitNextDay: false, durationMinutes: 1440 - entry };
  const exitNextDay = exit <= entry;
  return { exitNextDay, durationMinutes: exit + (exitNextDay ? 1440 : 0) - entry };
}

export function buildRange(
  date: string,
  entryTime: string,
  exitTime: string,
  exitNextDay: boolean,
): { startAt: Date; endAt: Date } {
  const entry = parseClock(entryTime);
  const exit = parseClock(exitTime);
  const day = DateTime.fromISO(date, { zone: env.APP_TIMEZONE }).startOf("day");
  const start = day.set({ hour: Math.floor(entry / 60), minute: entry % 60 });
  let end = day.plus({ days: exitNextDay ? 1 : 0 }).set({ hour: Math.floor(exit / 60), minute: exit % 60 });
  if (end <= start) end = end.plus({ days: 1 });
  return { startAt: start.toJSDate(), endAt: end.toJSDate() };
}
