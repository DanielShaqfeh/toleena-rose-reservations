import { eq } from "drizzle-orm";
import type { Request, RequestHandler } from "express";
import { jwtVerify, SignJWT } from "jose";
import { env } from "../config/env.js";
import { db } from "../db/client.js";
import { users, type Role } from "../db/schema.js";
import { forbidden, unauthorized } from "../lib/errors.js";
import type { AuthContext } from "../types/express.js";

const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const ISSUER = "toleena-rose-api";
const AUDIENCE = "toleena-rose-web";

export function signAccessToken(userId: string, role: Role): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secret);
}

async function verifyAccessToken(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, secret, {
    algorithms: ["HS256"],
    issuer: ISSUER,
    audience: AUDIENCE,
    clockTolerance: 5,
  });
  if (!payload.sub) throw new Error("missing subject");
  return payload.sub;
}

/**
 * The token only proves who the caller is; role and status are read from the
 * database on every request so deactivated or re-roled users lose access
 * immediately instead of when their token expires.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : undefined;
  if (!token) throw unauthorized();

  let userId: string;
  try {
    userId = await verifyAccessToken(token);
  } catch {
    throw unauthorized("INVALID_TOKEN", "Invalid or expired access token");
  }

  const [user] = await db
    .select({ id: users.id, role: users.role, status: users.status, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user || user.status !== "active") throw unauthorized("INVALID_TOKEN", "Invalid or expired access token");

  req.auth = { userId: user.id, role: user.role, name: user.name, email: user.email };
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth) throw unauthorized();
    if (!roles.includes(req.auth.role)) throw forbidden();
    next();
  };

export function actorOf(req: Request): AuthContext {
  if (!req.auth) throw unauthorized();
  return req.auth;
}
