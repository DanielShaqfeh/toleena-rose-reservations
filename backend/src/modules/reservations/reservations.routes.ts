import { Router } from "express";
import { forbidden } from "../../lib/errors.js";
import { actorOf, authenticate, requireRole } from "../../middleware/auth.js";
import { actorFrom } from "../audit/audit.service.js";
import {
  createReservationSchema,
  listQuerySchema,
  quoteSchema,
  reservationId,
  updateReservationSchema,
} from "./reservations.schemas.js";
import {
  createReservation,
  deleteReservation,
  getReservation,
  listReservations,
  quoteReservation,
  restoreReservation,
  updateReservation,
} from "./reservations.service.js";

export const reservationsRouter = Router();

reservationsRouter.use(authenticate);

reservationsRouter.get("/", async (req, res) => {
  const query = listQuerySchema.parse(req.query);
  if (actorOf(req).role === "viewer" && (query.scope !== "current" || query.status === "completed")) {
    throw forbidden("VIEWER_SCOPE", "Viewers can only see current reservations");
  }
  res.json(await listReservations(query, { includeCreator: true }));
});

reservationsRouter.post("/quote", requireRole("admin", "staff"), async (req, res) => {
  res.json(await quoteReservation(quoteSchema.parse(req.body)));
});

reservationsRouter.post("/", requireRole("admin", "staff"), async (req, res) => {
  actorOf(req);
  const reservation = await createReservation(createReservationSchema.parse(req.body), actorFrom(req));
  res.status(201).json(reservation);
});

reservationsRouter.get("/:id", async (req, res) => {
  const reservation = await getReservation(reservationId.parse(req.params.id));
  if (actorOf(req).role === "viewer" && reservation.status !== "pending" && reservation.status !== "confirmed") {
    throw forbidden("VIEWER_SCOPE", "Viewers can only see current reservations");
  }
  res.json(reservation);
});

reservationsRouter.patch("/:id", requireRole("admin", "staff"), async (req, res) => {
  const reservation = await updateReservation(
    reservationId.parse(req.params.id),
    updateReservationSchema.parse(req.body),
    actorFrom(req),
  );
  res.json(reservation);
});

reservationsRouter.post("/:id/restore", requireRole("admin", "staff"), async (req, res) => {
  res.json(await restoreReservation(reservationId.parse(req.params.id), actorFrom(req)));
});

reservationsRouter.delete("/:id", requireRole("admin", "staff"), async (req, res) => {
  await deleteReservation(reservationId.parse(req.params.id), actorFrom(req));
  res.status(204).end();
});
