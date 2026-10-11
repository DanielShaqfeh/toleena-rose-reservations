import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import * as schema from "./schema.js";

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: env.DATABASE_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 15_000,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: true } : undefined,
});

// An idle client dropping its connection emits "error"; without a listener that would crash the process.
pool.on("error", (error) => logger.error({ err: error }, "Idle database client error"));

export const db = drizzle(pool, { schema });

export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;

const RESERVATION_LOCK_KEY = 7_201_001;
const STAFF_LOCK_KEY = 7_201_002;

// Serialises writers that must see each other's committed reservations (conflict checks). 
export async function lockReservations(tx: Transaction): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(${RESERVATION_LOCK_KEY})`);
}

export async function lockStaff(tx: Transaction): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(${STAFF_LOCK_KEY})`);
}
