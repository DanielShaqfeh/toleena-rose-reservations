import { eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { viewerLink } from "../../db/schema.js";
import { notFound } from "../../lib/errors.js";
import { randomToken, safeEqual } from "../../lib/crypto.js";
import { recordAudit, type AuditActor } from "../audit/audit.service.js";

export async function getViewerLink(): Promise<{ token: string; createdAt: string } | null> {
  const [row] = await db.select().from(viewerLink).where(eq(viewerLink.id, 1)).limit(1);
  return row ? { token: row.token, createdAt: row.createdAt.toISOString() } : null;
}

export async function regenerateViewerLink(actor: AuditActor) {
  return db.transaction(async (tx) => {
    const token = randomToken(32);
    const [row] = await tx
      .insert(viewerLink)
      .values({ id: 1, token, createdAt: new Date() })
      .onConflictDoUpdate({ target: viewerLink.id, set: { token, createdAt: new Date() } })
      .returning();
    if (!row) throw new Error("Failed to store viewer link");
    await recordAudit(tx, actor, { action: "viewer_link.regenerated", entityType: "viewer_link", entityId: "1" });
    return { token: row.token, createdAt: row.createdAt.toISOString() };
  });
}

export async function revokeViewerLink(actor: AuditActor): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(viewerLink).where(eq(viewerLink.id, 1));
    await recordAudit(tx, actor, { action: "viewer_link.revoked", entityType: "viewer_link", entityId: "1" });
  });
}

export async function assertViewerToken(token: string): Promise<void> {
  const [row] = await db.select({ token: viewerLink.token }).from(viewerLink).where(eq(viewerLink.id, 1)).limit(1);
  if (!row || !safeEqual(row.token, token)) throw notFound("VIEWER_LINK_INVALID", "This link is invalid or has been revoked");
}
