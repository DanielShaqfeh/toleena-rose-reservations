import { Router } from "express";
import { z } from "zod";
import { passwordSchema } from "../../lib/password.js";
import { tokenLinkLimiter } from "../../middleware/rateLimit.js";
import { acceptInvite, describeInvite } from "./invites.service.js";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/);
const acceptSchema = z.object({ password: passwordSchema });

export const invitesRouter = Router();

invitesRouter.get("/:token", tokenLinkLimiter, async (req, res) => {
  res.json(await describeInvite(tokenSchema.parse(req.params.token)));
});

invitesRouter.post("/:token/accept", tokenLinkLimiter, async (req, res) => {
  const token = tokenSchema.parse(req.params.token);
  const { password } = acceptSchema.parse(req.body);
  res.json(await acceptInvite(token, password, req.ip));
});
