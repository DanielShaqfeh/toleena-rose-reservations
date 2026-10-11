import { Router, type CookieOptions, type Response } from "express";
import { z } from "zod";
import { env, isProduction } from "../../config/env.js";
import { actorOf, authenticate } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/originCheck.js";
import { forgotPasswordLimiter, loginLimiter, refreshLimiter } from "../../middleware/rateLimit.js";
import { AppError, unauthorized } from "../../lib/errors.js";
import { getProfile, login, logout, refresh, type IssuedSession } from "./auth.service.js";
import { requestPasswordResetInBackground } from "./passwordReset.service.js";

const REFRESH_COOKIE = "rt";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().default(false),
});

const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).strict();

function baseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/api/auth",
    domain: env.COOKIE_DOMAIN,
  };
}

function setRefreshCookie(res: Response, session: IssuedSession): void {
  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    ...baseCookieOptions(),
    ...(session.persistent ? { expires: session.refreshExpiresAt } : {}),
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions());
}

function sessionBody(session: IssuedSession) {
  return { accessToken: session.accessToken, expiresIn: session.expiresIn, user: session.user };
}

export const authRouter = Router();

authRouter.post("/login", loginLimiter, async (req, res) => {
  const { email, password, rememberMe } = loginSchema.parse(req.body);
  const session = await login(email, password, rememberMe, { ip: req.ip, userAgent: req.get("user-agent") });
  setRefreshCookie(res, session);
  res.json(sessionBody(session));
});

authRouter.post("/forgot-password", forgotPasswordLimiter, (req, res) => {
  const { email } = forgotSchema.parse(req.body);
  requestPasswordResetInBackground(email, req.ip);
  res.status(202).json({ status: "accepted", expiresInMinutes: env.RESET_TTL_MINUTES });
});

authRouter.post("/refresh", refreshLimiter, requireTrustedOrigin, async (req, res) => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE];
  if (typeof token !== "string" || token.length === 0) throw unauthorized("NO_REFRESH_TOKEN", "No active session");
  try {
    const session = await refresh(token, { ip: req.ip, userAgent: req.get("user-agent") });
    setRefreshCookie(res, session);
    res.json(sessionBody(session));
  } catch (error) {
    // A racing refresh leaves the browser holding the winner's fresh cookie; clearing it would sign the user out.
    if (!(error instanceof AppError && error.code === "REFRESH_RACE")) clearRefreshCookie(res);
    throw error;
  }
});

authRouter.post("/logout", requireTrustedOrigin, async (req, res) => {
  const token: unknown = req.cookies?.[REFRESH_COOKIE];
  await logout(typeof token === "string" ? token : undefined);
  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.get("/me", authenticate, async (req, res) => {
  res.json({ user: await getProfile(actorOf(req).userId) });
});
