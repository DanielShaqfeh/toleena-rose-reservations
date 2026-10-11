import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "../src/db/client.js";

async function plan(query: ReturnType<typeof sql>): Promise<string> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local enable_seqscan = off`);
    const result = await tx.execute(sql`explain ${query}`);
    return result.rows.map((row) => Object.values(row)[0]).join("\n");
  });
}

describe("search indexes", () => {
  it("serves partial-text searches from trigram indexes", async () => {
    expect(await plan(sql`select id from reservations where client_name ilike '%ali%'`)).toContain("reservations_client_name_trgm_idx");
    expect(await plan(sql`select id from reservations where client_phone ilike '%999%'`)).toContain("reservations_client_phone_trgm_idx");
    expect(await plan(sql`select id from reservations where id ilike '%0012%'`)).toContain("reservations_id_trgm_idx");
  });

  it("serves status, date and type filters from btree indexes", async () => {
    expect(await plan(sql`select id from reservations where status = 'pending' and date >= '2026-01-01'`)).toContain("reservations_status_date_idx");
    expect(await plan(sql`select id from reservations where type = 'night' and date >= '2026-01-01'`)).toContain("reservations_type_date_idx");
  });
});
