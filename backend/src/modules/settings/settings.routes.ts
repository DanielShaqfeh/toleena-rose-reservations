import { Router } from "express";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { actorFrom } from "../audit/audit.service.js";
import { getSettings, updateSettings, updateSettingsSchema } from "./settings.service.js";

export const settingsRouter = Router();

settingsRouter.use(authenticate);

settingsRouter.get("/", async (_req, res) => {
  res.json(await getSettings());
});

settingsRouter.patch("/", requireRole("admin"), async (req, res) => {
  const input = updateSettingsSchema.parse(req.body);
  res.json(await updateSettings(input, actorFrom(req)));
});
