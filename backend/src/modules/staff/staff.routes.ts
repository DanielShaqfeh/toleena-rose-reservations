import { Router } from "express";
import { z } from "zod";
import { authenticate, requireRole } from "../../middleware/auth.js";
import { actorFrom } from "../audit/audit.service.js";
import {
  createStaff,
  createStaffSchema,
  deleteStaff,
  listStaff,
  reissueLink,
  updateStaff,
  updateStaffSchema,
} from "./staff.service.js";

const idSchema = z.string().uuid();

export const staffRouter = Router();

staffRouter.use(authenticate, requireRole("admin"));

staffRouter.get("/", async (_req, res) => {
  res.json({ data: await listStaff() });
});

staffRouter.post("/", async (req, res) => {
  res.status(201).json(await createStaff(createStaffSchema.parse(req.body), actorFrom(req)));
});

staffRouter.patch("/:id", async (req, res) => {
  res.json(await updateStaff(idSchema.parse(req.params.id), updateStaffSchema.parse(req.body), actorFrom(req)));
});

staffRouter.delete("/:id", async (req, res) => {
  await deleteStaff(idSchema.parse(req.params.id), actorFrom(req));
  res.status(204).end();
});

staffRouter.post("/:id/link", async (req, res) => {
  res.json(await reissueLink(idSchema.parse(req.params.id), actorFrom(req)));
});
