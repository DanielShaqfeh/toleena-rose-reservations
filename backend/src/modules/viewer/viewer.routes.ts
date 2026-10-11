import { Router } from "express";
import { z } from "zod";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { tokenLinkLimiter } from "../../middleware/rateLimit.js";
import { actorFrom } from "../audit/audit.service.js";
import { listQuerySchema } from "../reservations/reservations.schemas.js";
import { listReservations } from "../reservations/reservations.service.js";
import { getViewerLink, regenerateViewerLink, revokeViewerLink, assertViewerToken } from "./viewer.service.js";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/);

/** Admin management of the shared read-only link. */
export const viewerLinkAdminRouter = Router();
viewerLinkAdminRouter.use(authenticate, requireRole("admin"));

viewerLinkAdminRouter.get("/", async (_req, res) => {
  res.json({ link: await getViewerLink() });
});

viewerLinkAdminRouter.post("/regenerate", async (req, res) => {
  res.json({ link: await regenerateViewerLink(actorFrom(req)) });
});

viewerLinkAdminRouter.delete("/", async (req, res) => {
  await revokeViewerLink(actorFrom(req));
  res.status(204).end();
});

/** Public, token-gated, read-only access. */
export const viewerPublicRouter = Router();

viewerPublicRouter.get("/:token/reservations", tokenLinkLimiter, async (req, res) => {
  await assertViewerToken(tokenSchema.parse(req.params.token));
  res.json(await listReservations({ ...listQuerySchema.parse(req.query), scope: "current" }, { includeCreator: false }));
});
