import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { analyticsQuerySchema, getAnalytics } from "./analytics.service.js";

export const analyticsRouter = Router();

analyticsRouter.get("/", authenticate, requireRole("admin"), async (req, res) => {
  res.json(await getAnalytics(analyticsQuerySchema.parse(req.query).range));
});
