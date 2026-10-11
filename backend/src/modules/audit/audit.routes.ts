import { count, desc } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../db/client.js";
import { auditLogs } from "../../db/schema.js";
import { authenticate, requireRole } from "../../middleware/auth.js";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const auditRouter = Router();

auditRouter.get("/", authenticate, requireRole("admin"), async (req, res) => {
  const { page, pageSize } = querySchema.parse(req.query);
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ value: count() }).from(auditLogs),
  ]);
  res.json({
    data: rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actorName,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: row.metadata,
      createdAt: row.createdAt.toISOString(),
    })),
    page,
    pageSize,
    total: total?.value ?? 0,
  });
});
