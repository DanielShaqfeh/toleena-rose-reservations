import type { Request } from "express";
import { auditLogs } from "../../db/schema.js";
import type { Executor } from "../../db/client.js";

export interface AuditActor {
  userId: string | null;
  name: string;
  ip: string | undefined;
}

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}

export function actorFrom(req: Request): AuditActor {
  return { userId: req.auth?.userId ?? null, name: req.auth?.name ?? "system", ip: req.ip };
}

export async function recordAudit(executor: Executor, actor: AuditActor, entry: AuditEntry): Promise<void> {
  await executor.insert(auditLogs).values({
    actorId: actor.userId,
    actorName: actor.name,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    metadata: entry.metadata ?? {},
    ip: actor.ip ?? null,
  });
}
