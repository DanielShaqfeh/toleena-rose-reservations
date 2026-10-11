import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const ROLES = ["admin", "staff", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUSES = ["invited", "active"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const RESERVATION_TYPES = ["morning", "night", "fullDay", "party", "eidAdha"] as const;
export type ReservationType = (typeof RESERVATION_TYPES)[number];

export const RESERVATION_STATUSES = ["confirmed", "pending", "completed", "cancelled", "noShow"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const INVITE_PURPOSES = ["invite", "reset"] as const;
export type InvitePurpose = (typeof INVITE_PURPOSES)[number];

const oneOf = (column: AnyPgColumn, values: readonly string[]): SQL =>
  sql`${column} in (${sql.raw(values.map((value) => `'${value}'`).join(", "))})`;

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull().default(""),
    role: text("role").$type<Role>().notNull(),
    status: text("status").$type<UserStatus>().notNull().default("invited"),
    passwordHash: text("password_hash"),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: timestamptz("locked_until"),
    lastLoginAt: timestamptz("last_login_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_role_valid", oneOf(t.role, ROLES)),
    check("users_status_valid", oneOf(t.status, USER_STATUSES)),
    check("users_active_has_password", sql`${t.status} <> 'active' or ${t.passwordHash} is not null`),
  ],
);

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    familyId: uuid("family_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    persistent: boolean("persistent").notNull(),
    userAgent: text("user_agent"),
    ip: text("ip"),
    issuedAt: timestamptz("issued_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
    revokedAt: timestamptz("revoked_at"),
    replacedById: uuid("replaced_by_id"),
  },
  (t) => [
    uniqueIndex("refresh_tokens_hash_unique").on(t.tokenHash),
    index("refresh_tokens_user_idx").on(t.userId),
    index("refresh_tokens_family_idx").on(t.familyId),
    index("refresh_tokens_expiry_idx").on(t.expiresAt),
  ],
);

export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").$type<InvitePurpose>().notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    usedAt: timestamptz("used_at"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invites_token_hash_unique").on(t.tokenHash),
    index("invites_user_idx").on(t.userId),
    check("invites_purpose_valid", oneOf(t.purpose, INVITE_PURPOSES)),
  ],
);

export const packageSettings = pgTable(
  "package_settings",
  {
    type: text("type").$type<ReservationType>().primaryKey(),
    label: text("label").notNull(),
    active: boolean("active").notNull().default(true),
    regularPrice: numeric("regular_price", { precision: 10, scale: 2 }).notNull(),
    weekendPrice: numeric("weekend_price", { precision: 10, scale: 2 }).notNull(),
    entryTime: text("entry_time"),
    exitTime: text("exit_time"),
    exitNextDay: boolean("exit_next_day").notNull().default(false),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("package_settings_type_valid", oneOf(t.type, RESERVATION_TYPES)),
    check("package_settings_prices_non_negative", sql`${t.regularPrice} >= 0 and ${t.weekendPrice} >= 0`),
    check(
      "package_settings_party_has_no_window",
      sql`(${t.type} = 'party' and ${t.entryTime} is null and ${t.exitTime} is null) or (${t.type} <> 'party' and ${t.entryTime} is not null and ${t.exitTime} is not null)`,
    ),
  ],
);

export const discountSettings = pgTable(
  "discount_settings",
  {
    id: integer("id").primaryKey().default(1),
    months: integer("months").array().notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("discount_settings_singleton", sql`${t.id} = 1`),
    check("discount_settings_amount_non_negative", sql`${t.amount} >= 0`),
    check("discount_settings_months_valid", sql`${t.months} <@ array[1,2,3,4,5,6,7,8,9,10,11,12]`),
  ],
);

export const resortInfo = pgTable(
  "resort_info",
  {
    id: integer("id").primaryKey().default(1),
    mapsUrl: text("maps_url").notNull().default(""),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [check("resort_info_singleton", sql`${t.id} = 1`)],
);

export const guardInfo = pgTable(
  "guard_info",
  {
    id: integer("id").primaryKey().default(1),
    name: text("name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [check("guard_info_singleton", sql`${t.id} = 1`)],
);

export const viewerLink = pgTable(
  "viewer_link",
  {
    id: integer("id").primaryKey().default(1),
    token: text("token").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [check("viewer_link_singleton", sql`${t.id} = 1`)],
);

export const reservations = pgTable(
  "reservations",
  {
    id: text("id").primaryKey(),
    clientName: text("client_name").notNull(),
    clientPhone: text("client_phone").notNull(),
    type: text("type").$type<ReservationType>().notNull(),
    date: date("date", { mode: "string" }).notNull(),
    entryTime: text("entry_time").notNull(),
    exitTime: text("exit_time").notNull(),
    exitNextDay: boolean("exit_next_day").notNull().default(false),
    startAt: timestamptz("start_at").notNull(),
    endAt: timestamptz("end_at").notNull(),
    numberOfPeople: integer("number_of_people").notNull(),
    status: text("status").$type<ReservationStatus>().notNull(),
    closedAutomatically: boolean("closed_automatically").notNull().default(false),
    previousStatus: text("previous_status").$type<ReservationStatus>(),
    basePrice: numeric("base_price", { precision: 10, scale: 2 }).notNull(),
    additionalAmount: numeric("additional_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    amountPaid: numeric("amount_paid", { precision: 10, scale: 2 }).notNull().default("0"),
    notes: text("notes").notNull().default(""),
    ticketIssuedDate: date("ticket_issued_date", { mode: "string" }).notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("reservations_date_idx").on(t.date),
    index("reservations_status_date_idx").on(t.status, t.date),
    index("reservations_created_by_idx").on(t.createdBy),
    index("reservations_type_date_idx").on(t.type, t.date),
    index("reservations_client_name_trgm_idx").using("gin", t.clientName.op("gin_trgm_ops")),
    index("reservations_client_phone_trgm_idx").using("gin", t.clientPhone.op("gin_trgm_ops")),
    index("reservations_id_trgm_idx").using("gin", t.id.op("gin_trgm_ops")),
    check("reservations_type_valid", oneOf(t.type, RESERVATION_TYPES)),
    check("reservations_status_valid", oneOf(t.status, RESERVATION_STATUSES)),
    check("reservations_previous_status_valid", sql`${t.previousStatus} is null or ${oneOf(t.previousStatus, RESERVATION_STATUSES)}`),
    check("reservations_time_range_valid", sql`${t.endAt} > ${t.startAt}`),
    check("reservations_guests_positive", sql`${t.numberOfPeople} > 0`),
    check(
      "reservations_amounts_valid",
      sql`${t.basePrice} >= 0 and ${t.additionalAmount} >= 0 and ${t.discountAmount} >= 0 and ${t.amountPaid} >= 0`,
    ),
    check(
      "reservations_paid_within_total",
      sql`${t.amountPaid} <= greatest(${t.basePrice} + ${t.additionalAmount} - ${t.discountAmount}, 0)`,
    ),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ip: text("ip"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_created_idx").on(t.createdAt),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
  ],
);
