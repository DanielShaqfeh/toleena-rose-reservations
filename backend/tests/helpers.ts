import { readFileSync } from "node:fs";
import path from "node:path";
import { DateTime } from "luxon";
import request from "supertest";
import { sql } from "drizzle-orm";
import { createApp } from "../src/app.js";
import { db } from "../src/db/client.js";
import { reservations, users, type ReservationStatus, type ReservationType, type Role } from "../src/db/schema.js";
import { hashPassword } from "../src/lib/password.js";
import { buildRange } from "../src/lib/time.js";

export const app = createApp();
export const api = () => request(app);

export const PASSWORD = "Str0ngPassw0rd";
export const ORIGIN = "http://localhost:5173";

const SEED_SQL = readFileSync(path.resolve(import.meta.dirname, "../drizzle/0002_seed_defaults.sql"), "utf8")
  .split("--> statement-breakpoint")
  .map((statement) => statement.trim())
  .filter(Boolean);

export async function resetDatabase(): Promise<void> {
  await db.execute(
    sql`truncate table audit_logs, refresh_tokens, invites, viewer_link, reservations, users, package_settings, discount_settings, guard_info, resort_info restart identity cascade`,
  );
  await db.execute(sql`alter sequence reservation_number_seq restart with 1`);
  for (const statement of SEED_SQL) await db.execute(sql.raw(statement));
  await db.execute(sql`insert into resort_info (id, maps_url) values (1, '')`);
}

export interface TestUser {
  id: string;
  email: string;
  role: Role;
}

let counter = 0;

export async function createUser(role: Role, overrides: Partial<{ email: string; status: "active" | "invited" }> = {}): Promise<TestUser> {
  counter += 1;
  const email = overrides.email ?? `${role}${counter}@example.com`;
  const status = overrides.status ?? "active";
  const [row] = await db
    .insert(users)
    .values({
      name: `${role} ${counter}`,
      email,
      role,
      status,
      passwordHash: status === "active" ? await hashPassword(PASSWORD) : null,
    })
    .returning({ id: users.id });
  return { id: row!.id, email, role };
}

export interface Session {
  user: TestUser;
  token: string;
  cookies: string[];
  auth: { Authorization: string };
}

export async function signIn(role: Role, rememberMe = false): Promise<Session> {
  const user = await createUser(role);
  const response = await api().post("/api/auth/login").send({ email: user.email, password: PASSWORD, rememberMe });
  if (response.status !== 200) throw new Error(`Login failed: ${response.status} ${JSON.stringify(response.body)}`);
  const token = response.body.accessToken as string;
  return { user, token, cookies: response.headers["set-cookie"] as unknown as string[], auth: { Authorization: `Bearer ${token}` } };
}

/** The next date (at least `minDaysAhead` away) that falls on the given ISO weekday (1 = Mon ... 7 = Sun). */
export function nextWeekday(isoWeekday: number, minDaysAhead = 3, avoidMonths: number[] = []): string {
  let date = DateTime.now().setZone("Asia/Amman").startOf("day").plus({ days: minDaysAhead });
  while (date.weekday !== isoWeekday || avoidMonths.includes(date.month)) date = date.plus({ days: 1 });
  return date.toISODate()!;
}

export function shiftDate(date: string, days: number): string {
  return DateTime.fromISO(date, { zone: "utc" }).plus({ days }).toISODate()!;
}

export function today(): string {
  return DateTime.now().setZone("Asia/Amman").toISODate()!;
}

export const validReservation = (overrides: Record<string, unknown> = {}) => ({
  clientName: "Test Client",
  clientPhone: "+962 79 123 4567",
  type: "morning",
  date: nextWeekday(2, 3, [4, 5, 9, 10]),
  numberOfPeople: 10,
  status: "confirmed",
  ...overrides,
});

interface RowOverrides {
  id: string;
  type: ReservationType;
  date: string;
  status: ReservationStatus;
  entryTime: string;
  exitTime: string;
  exitNextDay: boolean;
  basePrice: string;
  discountAmount: string;
  amountPaid: string;
}

/** Inserts a reservation directly, bypassing validation (e.g. dates in the past). */
export async function insertReservation(overrides: Partial<RowOverrides> & { date: string }, createdBy?: string): Promise<string> {
  const entryTime = overrides.entryTime ?? "11:00 AM";
  const exitTime = overrides.exitTime ?? "8:00 PM";
  const exitNextDay = overrides.exitNextDay ?? false;
  const { startAt, endAt } = buildRange(overrides.date, entryTime, exitTime, exitNextDay);
  const id = overrides.id ?? `RSV-${String(100 + counter++).padStart(4, "0")}`;
  await db.insert(reservations).values({
    id,
    clientName: "Seeded Client",
    clientPhone: "+962 79 000 0000",
    type: overrides.type ?? "morning",
    date: overrides.date,
    entryTime,
    exitTime,
    exitNextDay,
    startAt,
    endAt,
    numberOfPeople: 4,
    status: overrides.status ?? "confirmed",
    basePrice: overrides.basePrice ?? "150",
    additionalAmount: "0",
    discountAmount: overrides.discountAmount ?? "0",
    amountPaid: overrides.amountPaid ?? "0",
    notes: "",
    ticketIssuedDate: overrides.date,
    createdBy: createdBy ?? null,
  });
  return id;
}
