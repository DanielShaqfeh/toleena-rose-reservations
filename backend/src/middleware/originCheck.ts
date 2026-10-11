import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { forbidden } from "../lib/errors.js";

/**
 * Cookie-authenticated endpoints are CSRF targets. Browsers always attach
 * Origin (or Sec-Fetch-Site) to cross-site writes, so anything that is not
 * from an allowed origin is rejected. Non-browser clients send neither header.
 */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    if (!env.CORS_ORIGINS.includes(origin)) throw forbidden("UNTRUSTED_ORIGIN", "Request origin is not allowed");
    return next();
  }
  const fetchSite = req.headers["sec-fetch-site"];
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw forbidden("UNTRUSTED_ORIGIN", "Request origin is not allowed");
  }
  next();
};
