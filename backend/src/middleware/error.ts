import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

interface PgError {
  code?: string;
  constraint?: string;
}

function isPgError(error: unknown): error is PgError {
  return typeof error === "object" && error !== null && "code" in error && typeof (error as PgError).code === "string";
}

function unwrap(error: unknown): unknown {
  let current = error;
  for (let depth = 0; depth < 4 && current instanceof Error && current.cause; depth++) current = current.cause;
  return current;
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const requestId = String(req.id);
  const respond = (status: number, code: string, message: string, details?: unknown) =>
    res.status(status).json({ error: { code, message, details, requestId } });

  if (error instanceof AppError) return respond(error.status, error.code, error.message, error.details);

  if (error instanceof ZodError) {
    return respond(
      400,
      "VALIDATION_ERROR",
      "Request validation failed",
      error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );
  }

  const bodyError = error as { type?: string; status?: number; statusCode?: number };
  if (bodyError?.type === "entity.parse.failed") return respond(400, "INVALID_JSON", "Request body is not valid JSON");
  if (bodyError?.type === "entity.too.large") return respond(413, "PAYLOAD_TOO_LARGE", "Request body is too large");
  const clientStatus = bodyError?.status ?? bodyError?.statusCode;
  if (typeof clientStatus === "number" && clientStatus >= 400 && clientStatus < 500) {
    return respond(clientStatus, "BAD_REQUEST", "The request could not be processed");
  }

  const cause = unwrap(error);
  if (isPgError(cause)) {
    if (cause.code === "23P01") {
      return respond(409, "RESERVATION_CONFLICT", "The selected time overlaps an existing reservation", { reason: "overlap" });
    }
    if (cause.code === "23505") return respond(409, "DUPLICATE", "A record with the same unique value already exists");
    if (cause.code === "23514") return respond(422, "CONSTRAINT_VIOLATION", "The data violates an integrity rule");
    if (cause.code === "23503") return respond(409, "REFERENCE_CONFLICT", "The record is referenced by other data");
  }

  logger.error({ err: error, requestId }, "Unhandled error");
  return respond(500, "INTERNAL_ERROR", "Something went wrong");
};
