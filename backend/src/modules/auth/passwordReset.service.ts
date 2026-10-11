import { and, desc, eq, isNull } from "drizzle-orm";
import { env } from "../../config/env.js";
import { db } from "../../db/client.js";
import { invites, users } from "../../db/schema.js";
import { logger } from "../../lib/logger.js";
import { recordAudit } from "../audit/audit.service.js";
import { sendInviteEmail } from "../invites/invites.mail.js";
import { issueInvite } from "../invites/invites.service.js";

/**
 * Emails a reset link to an active account. Silent for unknown, inactive or
 * recently-served addresses so the response never reveals which emails exist.
 */
export async function requestPasswordReset(email: string, ip: string | undefined): Promise<void> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || user.status !== "active") return;

  const [latest] = await db
    .select({ createdAt: invites.createdAt })
    .from(invites)
    .where(and(eq(invites.userId, user.id), eq(invites.purpose, "reset"), isNull(invites.usedAt)))
    .orderBy(desc(invites.createdAt))
    .limit(1);
  if (latest && Date.now() - latest.createdAt.getTime() < env.PASSWORD_RESET_COOLDOWN_SECONDS * 1000) return;

  const invite = await db.transaction(async (tx) => {
    const issued = await issueInvite(tx, user.id, "reset", null);
    await recordAudit(tx, { userId: user.id, name: user.name, ip }, { action: "password.reset_requested", entityType: "user", entityId: user.id });
    return issued;
  });

  await sendInviteEmail({ purpose: "reset", to: user.email, name: user.name, token: invite.token, expiresAt: invite.expiresAt });
}

/** Runs the reset in the background so response time does not depend on whether the account exists. */
export function requestPasswordResetInBackground(email: string, ip: string | undefined): void {
  requestPasswordReset(email, ip).catch((error: unknown) => logger.error({ err: error }, "Password reset request failed"));
}
