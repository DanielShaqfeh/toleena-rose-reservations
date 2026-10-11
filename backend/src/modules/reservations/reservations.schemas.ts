import { z } from "zod";
import { RESERVATION_STATUSES, RESERVATION_TYPES } from "../../db/schema.js";
import { CLOCK_PATTERN, isValidIsoDate } from "../../lib/time.js";
import { money } from "../settings/settings.service.js";

const isoDate = z.string().refine(isValidIsoDate, "Use a valid date in YYYY-MM-DD format");
const clock = z.string().regex(CLOCK_PATTERN, "Use the format H:MM AM/PM");
const phone = z
  .string()
  .trim()
  .regex(/^[+\d][\d\s()-]{4,31}$/, "Invalid phone number");

const fields = {
  clientName: z.string().trim().min(1).max(120),
  clientPhone: phone,
  type: z.enum(RESERVATION_TYPES),
  date: isoDate,
  partyStart: clock,
  numberOfPeople: z.number().int().min(1).max(500),
  discountAmount: money,
  additionalAmount: money,
  amountPaid: money,
  notes: z.string().trim().max(2000),
};

export const reservationId = z.string().regex(/^RSV-\d{4,}$/, "Invalid reservation id");

export const createReservationSchema = z
  .object({
    clientName: fields.clientName,
    clientPhone: fields.clientPhone,
    type: fields.type,
    date: fields.date,
    partyStart: fields.partyStart.optional(),
    numberOfPeople: fields.numberOfPeople,
    status: z.enum(["pending", "confirmed"]),
    discountAmount: fields.discountAmount.optional(),
    additionalAmount: fields.additionalAmount.default(0),
    amountPaid: fields.amountPaid.default(0),
    notes: fields.notes.default(""),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.type === "party" && value.partyStart === undefined) {
      ctx.addIssue({ code: "custom", path: ["partyStart"], message: "Party reservations require a start time" });
    }
    if (value.type !== "party" && value.partyStart !== undefined) {
      ctx.addIssue({ code: "custom", path: ["partyStart"], message: "Only party reservations have a start time" });
    }
  });

export const updateReservationSchema = z
  .object({
    clientName: fields.clientName.optional(),
    clientPhone: fields.clientPhone.optional(),
    type: fields.type.optional(),
    date: fields.date.optional(),
    partyStart: fields.partyStart.optional(),
    numberOfPeople: fields.numberOfPeople.optional(),
    status: z.enum(["pending", "confirmed", "cancelled", "noShow"]).optional(),
    discountAmount: fields.discountAmount.optional(),
    additionalAmount: fields.additionalAmount.optional(),
    amountPaid: fields.amountPaid.optional(),
    notes: fields.notes.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const quoteSchema = z
  .object({ type: fields.type, date: isoDate, partyStart: fields.partyStart.optional() })
  .strict();

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

export const listQuerySchema = z
  .object({
    scope: z.enum(["current", "finished", "all"]).default("current"),
    search: z
      .string()
      .trim()
      .max(100)
      .transform((value) => (value === "" ? undefined : escapeLike(value)))
      .optional(),
    type: z.enum(RESERVATION_TYPES).optional(),
    status: z.enum(RESERVATION_STATUSES).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(200).default(50),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    message: "from must not be after to",
    path: ["from"],
  });

export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type UpdateReservationInput = z.infer<typeof updateReservationSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
