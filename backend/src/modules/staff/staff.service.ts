import { and, asc, count, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, lockStaff } from "../../db/client.js";
import { invites, ROLES, users, type Role } from "../../db/schema.js";
import { conflict, notFound, unprocessable } from "../../lib/errors.js";
import { recordAudit, type AuditActor } from "../audit/audit.service.js";
import { sendInviteEmail } from "../invites/invites.mail.js";
import { issueInvite } from "../invites/invites.service.js";

const phone = z
  .string()
  .trim()
  .max(32)
  .refine((value) => value === "" || /^[+\d][\d\s()-]{4,31}$/.test(value), "Invalid phone number");

const email = z.string().trim().toLowerCase().email().max(254);

export const createStaffSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email,
    phone: phone.default(""),
    role: z.enum(ROLES),
  })
  .strict();

export const updateStaffSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    email: email.optional(),
    phone: phone.optional(),
    role: z.enum(ROLES).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

type UserRow = typeof users.$inferSelect;

export interface StaffDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: UserRow["status"];
}

const toDto = (row: UserRow): StaffDto => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone,
  role: row.role,
  status: row.status,
});

const serializeInvite = (invite: { token: string; expiresAt: Date }) => ({
  inviteToken: invite.token,
  inviteExpiresAt: invite.expiresAt.toISOString(),
});

export async function listStaff(): Promise<StaffDto[]> {
  const rows = await db.select().from(users).orderBy(asc(users.createdAt), asc(users.id));
  return rows.map(toDto);
}

async function otherActiveAdmins(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], excludeId: string): Promise<number> {
  const [result] = await tx
    .select({ value: count() })
    .from(users)
    .where(and(eq(users.role, "admin"), eq(users.status, "active"), ne(users.id, excludeId)));
  return result?.value ?? 0;
}

export async function createStaff(input: CreateStaffInput, actor: AuditActor) {
  const result = await db.transaction(async (tx) => {
    await lockStaff(tx);
    const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, input.email)).limit(1);
    if (existing) throw conflict("EMAIL_TAKEN", "A staff member with this email already exists");

    const [created] = await tx
      .insert(users)
      .values({ name: input.name, email: input.email, phone: input.phone, role: input.role, status: "invited" })
      .returning();
    if (!created) throw new Error("Failed to create staff member");

    const invite = await issueInvite(tx, created.id, "invite", actor.userId);
    await recordAudit(tx, actor, {
      action: "staff.created",
      entityType: "user",
      entityId: created.id,
      metadata: { email: created.email, role: created.role },
    });
    return { staff: toDto(created), invite };
  });

  const emailSent = await sendInviteEmail({
    purpose: "invite",
    to: result.staff.email,
    name: result.staff.name,
    token: result.invite.token,
    expiresAt: result.invite.expiresAt,
  });
  return { staff: result.staff, ...serializeInvite(result.invite), emailSent };
}

export async function updateStaff(id: string, patch: UpdateStaffInput, actor: AuditActor): Promise<StaffDto> {
  return db.transaction(async (tx) => {
    await lockStaff(tx);
    const [target] = await tx.select().from(users).where(eq(users.id, id)).for("update").limit(1);
    if (!target) throw notFound("STAFF_NOT_FOUND", "Staff member not found");

    if (patch.role !== undefined && patch.role !== target.role) {
      if (id === actor.userId) throw unprocessable("CANNOT_CHANGE_OWN_ROLE", "You cannot change your own role");
      if (target.role === "admin" && target.status === "active" && (await otherActiveAdmins(tx, id)) === 0) {
        throw unprocessable("LAST_ADMIN", "At least one active admin is required");
      }
    }

    if (patch.email !== undefined && patch.email !== target.email) {
      const [taken] = await tx.select({ id: users.id }).from(users).where(eq(users.email, patch.email)).limit(1);
      if (taken) throw conflict("EMAIL_TAKEN", "A staff member with this email already exists");
    }

    // Links already emailed to the old address must not work for the new identity.
    if (patch.email !== undefined && patch.email !== target.email) {
      await tx.delete(invites).where(and(eq(invites.userId, id), isNull(invites.usedAt)));
    }

    const [updated] = await tx
      .update(users)
      .set({
        name: patch.name ?? target.name,
        email: patch.email ?? target.email,
        phone: patch.phone ?? target.phone,
        role: patch.role ?? target.role,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    if (!updated) throw new Error("Failed to update staff member");

    await recordAudit(tx, actor, {
      action: "staff.updated",
      entityType: "user",
      entityId: id,
      metadata: { fields: Object.keys(patch), ...(patch.role && patch.role !== target.role ? { roleFrom: target.role, roleTo: patch.role } : {}) },
    });
    return toDto(updated);
  });
}

export async function deleteStaff(id: string, actor: AuditActor): Promise<void> {
  await db.transaction(async (tx) => {
    await lockStaff(tx);
    if (id === actor.userId) throw unprocessable("CANNOT_DELETE_SELF", "You cannot delete your own account");

    const [target] = await tx.select().from(users).where(eq(users.id, id)).for("update").limit(1);
    if (!target) throw notFound("STAFF_NOT_FOUND", "Staff member not found");
    if (target.role === "admin" && target.status === "active" && (await otherActiveAdmins(tx, id)) === 0) {
      throw unprocessable("LAST_ADMIN", "At least one active admin is required");
    }

    await tx.delete(users).where(eq(users.id, id));
    await recordAudit(tx, actor, {
      action: "staff.deleted",
      entityType: "user",
      entityId: id,
      metadata: { email: target.email, role: target.role },
    });
  });
}

/** Issues a fresh link: an invite for pending members, a password reset for active ones. */
export async function reissueLink(id: string, actor: AuditActor) {
  const result = await db.transaction(async (tx) => {
    const [target] = await tx.select().from(users).where(eq(users.id, id)).for("update").limit(1);
    if (!target) throw notFound("STAFF_NOT_FOUND", "Staff member not found");

    const invite = await issueInvite(tx, id, target.status === "invited" ? "invite" : "reset", actor.userId);
    await recordAudit(tx, actor, {
      action: invite.purpose === "invite" ? "staff.invite_reissued" : "staff.password_reset_issued",
      entityType: "user",
      entityId: id,
      metadata: { email: target.email },
    });
    return { invite, email: target.email, name: target.name };
  });

  const emailSent = await sendInviteEmail({
    purpose: result.invite.purpose,
    to: result.email,
    name: result.name,
    token: result.invite.token,
    expiresAt: result.invite.expiresAt,
  });
  return { purpose: result.invite.purpose, ...serializeInvite(result.invite), emailSent };
}
