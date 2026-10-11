import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, type Executor } from "../../db/client.js";
import {
  discountSettings,
  guardInfo,
  packageSettings,
  resortInfo,
  RESERVATION_TYPES,
  type ReservationType,
} from "../../db/schema.js";
import type { DiscountRule } from "../../domain/pricing.js";
import { notFound, unprocessable } from "../../lib/errors.js";
import { centsToNumeric, fromCents, numericToCents, toCents } from "../../lib/money.js";
import { CLOCK_PATTERN, resolveWindow } from "../../lib/time.js";
import { recordAudit, type AuditActor } from "../audit/audit.service.js";

export interface PackageConfig {
  type: ReservationType;
  label: string;
  active: boolean;
  regularCents: number;
  weekendCents: number;
  entryTime: string | null;
  exitTime: string | null;
  exitNextDay: boolean;
}

export const money = z
  .number()
  .min(0)
  .max(100_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "At most 2 decimal places");

const clock = z.string().regex(CLOCK_PATTERN, "Use the format H:MM AM/PM");
const phone = z
  .string()
  .trim()
  .max(32)
  .refine((value) => value === "" || /^[+\d][\d\s()-]{4,31}$/.test(value), "Invalid phone number");

const mapsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    if (value === "") return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use a valid https link");

const packagePatch = z
  .object({
    type: z.enum(RESERVATION_TYPES),
    label: z.string().trim().min(1).max(40).optional(),
    active: z.boolean().optional(),
    regularPrice: money.optional(),
    weekendPrice: money.optional(),
    entryTime: clock.optional(),
    exitTime: clock.optional(),
  })
  .strict();

export const updateSettingsSchema = z
  .object({
    packages: z.array(packagePatch).max(RESERVATION_TYPES.length).optional(),
    discount: z.object({ months: z.array(z.number().int().min(1).max(12)).max(12), amount: money }).strict().optional(),
    guard: z.object({ name: z.string().trim().max(120), phone }).strict().optional(),
    resort: z.object({ mapsUrl: mapsUrl }).strict().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one section to update");

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

const FLAT_PRICE_TYPES: readonly ReservationType[] = ["party", "eidAdha"];

function toConfig(row: typeof packageSettings.$inferSelect): PackageConfig {
  return {
    type: row.type,
    label: row.label,
    active: row.active,
    regularCents: numericToCents(row.regularPrice),
    weekendCents: numericToCents(row.weekendPrice),
    entryTime: row.entryTime,
    exitTime: row.exitTime,
    exitNextDay: row.exitNextDay,
  };
}

export async function loadPackages(executor: Executor): Promise<Map<ReservationType, PackageConfig>> {
  const rows = await executor.select().from(packageSettings);
  return new Map(rows.map((row) => [row.type, toConfig(row)]));
}

export async function loadDiscount(executor: Executor): Promise<DiscountRule> {
  const [row] = await executor.select().from(discountSettings).where(eq(discountSettings.id, 1)).limit(1);
  if (!row) throw notFound("SETTINGS_MISSING", "Discount settings are not initialised");
  return { months: row.months, amountCents: numericToCents(row.amount) };
}

export async function getSettings(executor: Executor = db) {
  const [packages, discount, [guard], [resort]] = await Promise.all([
    loadPackages(executor),
    loadDiscount(executor),
    executor.select().from(guardInfo).where(eq(guardInfo.id, 1)).limit(1),
    executor.select().from(resortInfo).where(eq(resortInfo.id, 1)).limit(1),
  ]);

  return {
    packages: RESERVATION_TYPES.flatMap((type) => {
      const pkg = packages.get(type);
      if (!pkg) return [];
      return [
        {
          type: pkg.type,
          label: pkg.label,
          active: pkg.active,
          regularPrice: fromCents(pkg.regularCents),
          weekendPrice: fromCents(pkg.weekendCents),
          entryTime: pkg.entryTime,
          exitTime: pkg.exitTime,
          exitNextDay: pkg.exitNextDay,
        },
      ];
    }),
    discount: { months: [...discount.months].sort((a, b) => a - b), amount: fromCents(discount.amountCents) },
    guard: { name: guard?.name ?? "", phone: guard?.phone ?? "" },
    resort: { mapsUrl: resort?.mapsUrl ?? "" },
  };
}

const MAX_WINDOW_MINUTES = 36 * 60;

export async function updateSettings(input: UpdateSettingsInput, actor: AuditActor) {
  return db.transaction(async (tx) => {
    const changed: string[] = [];

    if (input.packages) {
      const seen = new Set<ReservationType>();
      const current = await loadPackages(tx);

      for (const patch of input.packages) {
        if (seen.has(patch.type)) throw unprocessable("DUPLICATE_PACKAGE", `Package "${patch.type}" appears more than once`);
        seen.add(patch.type);

        const existing = current.get(patch.type);
        if (!existing) throw notFound("PACKAGE_NOT_FOUND", `Package "${patch.type}" does not exist`);

        const flat = FLAT_PRICE_TYPES.includes(patch.type);
        if (patch.type === "party" && (patch.entryTime !== undefined || patch.exitTime !== undefined)) {
          throw unprocessable("PARTY_HAS_NO_WINDOW", "Party start time is chosen per reservation");
        }

        const regularCents = patch.regularPrice !== undefined ? toCents(patch.regularPrice) : existing.regularCents;
        const weekendCents = flat
          ? regularCents
          : patch.weekendPrice !== undefined
            ? toCents(patch.weekendPrice)
            : existing.weekendCents;

        let entryTime = existing.entryTime;
        let exitTime = existing.exitTime;
        let exitNextDay = existing.exitNextDay;
        if (patch.type !== "party") {
          entryTime = patch.entryTime ?? existing.entryTime;
          exitTime = patch.exitTime ?? existing.exitTime;
          if (entryTime && exitTime) {
            const window = resolveWindow(entryTime, exitTime);
            if (window.durationMinutes <= 0 || window.durationMinutes > MAX_WINDOW_MINUTES) {
              throw unprocessable("INVALID_TIME_WINDOW", "Exit time must leave a stay between 1 minute and 36 hours");
            }
            exitNextDay = window.exitNextDay;
          }
        }

        await tx
          .update(packageSettings)
          .set({
            label: patch.label ?? existing.label,
            active: patch.active ?? existing.active,
            regularPrice: centsToNumeric(regularCents),
            weekendPrice: centsToNumeric(weekendCents),
            entryTime,
            exitTime,
            exitNextDay,
            updatedAt: new Date(),
          })
          .where(eq(packageSettings.type, patch.type));
      }

      const after = await loadPackages(tx);
      if (![...after.values()].some((pkg) => pkg.active)) {
        throw unprocessable("NO_ACTIVE_PACKAGE", "At least one package must stay active");
      }
      changed.push(...[...seen].map((type) => `package:${type}`));
    }

    if (input.discount) {
      const months = [...new Set(input.discount.months)].sort((a, b) => a - b);
      await tx
        .update(discountSettings)
        .set({ months, amount: centsToNumeric(toCents(input.discount.amount)), updatedAt: new Date() })
        .where(eq(discountSettings.id, 1));
      changed.push("discount");
    }

    if (input.guard) {
      await tx
        .update(guardInfo)
        .set({ name: input.guard.name, phone: input.guard.phone, updatedAt: new Date() })
        .where(eq(guardInfo.id, 1));
      changed.push("guard");
    }

    if (input.resort) {
      await tx
        .insert(resortInfo)
        .values({ id: 1, mapsUrl: input.resort.mapsUrl })
        .onConflictDoUpdate({ target: resortInfo.id, set: { mapsUrl: input.resort.mapsUrl, updatedAt: new Date() } });
      changed.push("resort");
    }

    await recordAudit(tx, actor, { action: "settings.updated", entityType: "settings", entityId: "global", metadata: { changed } });
    return getSettings(tx);
  });
}
