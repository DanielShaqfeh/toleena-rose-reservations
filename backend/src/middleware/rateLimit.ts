import { ipKeyGenerator, rateLimit, type Options } from "express-rate-limit";
import { isTest } from "../config/env.js";
import { tooManyRequests } from "../lib/errors.js";

function limiter(options: Pick<Options, "windowMs" | "limit">) {
  return rateLimit({
    ...options,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => isTest,
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? "unknown"),
    handler: (_req, _res, next) => next(tooManyRequests()),
  });
}

export const globalLimiter = limiter({ windowMs: 60_000, limit: 300 });
export const loginLimiter = limiter({ windowMs: 15 * 60_000, limit: 20 });
export const refreshLimiter = limiter({ windowMs: 15 * 60_000, limit: 60 });
export const forgotPasswordLimiter = limiter({ windowMs: 15 * 60_000, limit: 10 });
export const tokenLinkLimiter = limiter({ windowMs: 15 * 60_000, limit: 30 });
