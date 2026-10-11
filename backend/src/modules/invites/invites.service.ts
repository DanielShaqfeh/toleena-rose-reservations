import { and, eq, isNull, ne } from "drizzle-orm";
import { env } from "../../config/env.js";
import type { Executor } from "../../db/client.js";
import { db } from "../../db/client.js";
import { invites, refreshTokens, users, type InvitePurpose } from "../../db/schema.js";
import { notFound } from "../../lib/errors.js";
import { randomToken, sha256 } from "../../lib/crypto.js";
import { hashPassword } from "../../lib/password.js";
import { recordAudit } from "../audit/audit.service.js";

export interface IssuedInvite {
  token: string;
  purpose: InvitePurpose;
  expiresAt: Date;
}

/** Replaces any outstanding invite for the user with a fresh single-use token. */
export async function issueInvite(
  executor: Executor,
  userId: string,
  purpose: InvitePurpose,
  createdBy: string | null,
): Promise<IssuedInvite> {
  await executor.delete(invites).where(and(eq(invites.userId, userId), isNull(invites.usedAt)));
  const token = randomToken(32);
  const lifetimeMs = purpose === "reset" ? env.RESET_TTL_MINUTES * 60_000 : env.INVITE_TTL_HOURS * 3_600_000;
  const expiresAt = new Date(Date.now() + lifetimeMs);
  await executor.insert(invites).values({ userId, purpose, tokenHash: sha256(token), expiresAt, createdBy });
  return { token, purpose, expiresAt };
}

const invalidInvite = () => notFound("INVITE_INVALID", "This link is invalid or has expired");

export async function describeInvite(token: string) {
  const [row] = await db
    .select({
      purpose: invites.purpose,
      expiresAt: invites.expiresAt,
      usedAt: invites.usedAt,
      name: users.name,
      email: users.email,
    })
    .from(invites)
    .innerJoin(users, eq(users.id, invites.userId))
    .where(eq(invites.tokenHash, sha256(token)))
    .limit(1);
  if (!row || row.usedAt || row.expiresAt <= new Date()) throw invalidInvite();
  return { purpose: row.purpose, name: row.name, email: row.email, expiresAt: row.expiresAt.toISOString() };
}

export async function acceptInvite(token: string, password: string, ip: string | undefined) {
  // Reject unknown links before spending CPU on password hashing.
  await describeInvite(token);
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(invites)
      .where(eq(invites.tokenHash, sha256(token)))
      .for("update")
      .limit(1);
    if (!invite || invite.usedAt || invite.expiresAt <= new Date()) throw invalidInvite();

    const [user] = await tx.select().from(users).where(eq(users.id, invite.userId)).limit(1);
    if (!user) throw invalidInvite();
    if (invite.purpose === "invite" && user.status !== "invited") throw invalidInvite();
    if (invite.purpose === "reset" && user.status !== "active") throw invalidInvite();

    const now = new Date();
    await tx
      .update(users)
      .set({ passwordHash, status: "active", failedLoginCount: 0, lockedUntil: null, updatedAt: now })
      .where(eq(users.id, user.id));
    await tx.update(invites).set({ usedAt: now }).where(eq(invites.id, invite.id));
    await tx.delete(invites).where(and(eq(invites.userId, user.id), ne(invites.id, invite.id), isNull(invites.usedAt)));
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.userId, user.id), isNull(refreshTokens.revokedAt)));

    await recordAudit(
      tx,
      { userId: user.id, name: user.name, ip },
      { action: invite.purpose === "invite" ? "invite.accepted" : "password.reset", entityType: "user", entityId: user.id },
    );
    return { email: user.email };
  });
}
