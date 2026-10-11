import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { db, type Executor } from "../../db/client.js";
import { invites, refreshTokens, users, type Role } from "../../db/schema.js";
import { randomToken, sha256 } from "../../lib/crypto.js";
import { unauthorized } from "../../lib/errors.js";
import { burnPasswordCheck, verifyPassword } from "../../lib/password.js";
import { signAccessToken } from "../../middleware/auth.js";

export interface SessionMeta {
  ip: string | undefined;
  userAgent: string | undefined;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
}

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  persistent: boolean;
  user: UserDto;
}

type UserRow = typeof users.$inferSelect;

const REUSE_GRACE_MS = 10_000;

const invalidCredentials = () => unauthorized("INVALID_CREDENTIALS", "Invalid email or password");

export function toUserDto(user: Pick<UserRow, "id" | "name" | "email" | "phone" | "role">): UserDto {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role };
}

function refreshLifetimeMs(persistent: boolean): number {
  return persistent ? env.REFRESH_TTL_REMEMBER_DAYS * 86_400_000 : env.REFRESH_TTL_SESSION_HOURS * 3_600_000;
}

async function issueSession(
  executor: Executor,
  user: UserRow,
  options: { persistent: boolean; familyId: string },
  meta: SessionMeta,
): Promise<IssuedSession & { refreshTokenId: string }> {
  const refreshToken = randomToken(32);
  const refreshExpiresAt = new Date(Date.now() + refreshLifetimeMs(options.persistent));
  const [stored] = await executor
    .insert(refreshTokens)
    .values({
      userId: user.id,
      familyId: options.familyId,
      tokenHash: sha256(refreshToken),
      persistent: options.persistent,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      ip: meta.ip ?? null,
      expiresAt: refreshExpiresAt,
    })
    .returning({ id: refreshTokens.id });
  if (!stored) throw new Error("Failed to persist refresh token");

  return {
    accessToken: await signAccessToken(user.id, user.role),
    expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
    refreshToken,
    refreshTokenId: stored.id,
    refreshExpiresAt,
    persistent: options.persistent,
    user: toUserDto(user),
  };
}

async function registerFailedLogin(userId: string): Promise<void> {
  await db
    .update(users)
    .set({
      failedLoginCount: sql`case when ${users.failedLoginCount} + 1 >= ${env.MAX_FAILED_LOGINS} then 0 else ${users.failedLoginCount} + 1 end`,
      lockedUntil: sql`case when ${users.failedLoginCount} + 1 >= ${env.MAX_FAILED_LOGINS} then now() + make_interval(mins => ${env.LOCKOUT_MINUTES}) else ${users.lockedUntil} end`,
    })
    .where(eq(users.id, userId));
}

export async function login(email: string, password: string, rememberMe: boolean, meta: SessionMeta): Promise<IssuedSession> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  const usable = user && user.status === "active" && user.passwordHash;
  const locked = user?.lockedUntil !== null && user?.lockedUntil !== undefined && user.lockedUntil > new Date();
  if (!user || !usable || locked) {
    await burnPasswordCheck(password);
    throw invalidCredentials();
  }

  if (!(await verifyPassword(user.passwordHash as string, password))) {
    await registerFailedLogin(user.id);
    throw invalidCredentials();
  }

  const [updated] = await db
    .update(users)
    .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() })
    .where(eq(users.id, user.id))
    .returning();
  return issueSession(db, updated ?? user, { persistent: rememberMe, familyId: randomUUID() }, meta);
}

type RefreshOutcome =
  | { kind: "ok"; session: IssuedSession }
  | { kind: "invalid" }
  | { kind: "race" };

/**
 * Rotates the refresh token. Presenting a token that was already rotated
 * means it leaked (or the client raced itself); outside a short grace window
 * the whole token family is revoked.
 */
export async function refresh(rawToken: string, meta: SessionMeta): Promise<IssuedSession> {
  const outcome = await db.transaction(async (tx): Promise<RefreshOutcome> => {
    const [row] = await tx
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(rawToken)))
      .for("update")
      .limit(1);
    if (!row) return { kind: "invalid" };

    const now = new Date();
    if (row.revokedAt) {
      if (row.replacedById && now.getTime() - row.revokedAt.getTime() < REUSE_GRACE_MS) return { kind: "race" };
      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.familyId, row.familyId), isNull(refreshTokens.revokedAt)));
      return { kind: "invalid" };
    }
    if (row.expiresAt <= now) return { kind: "invalid" };

    const [user] = await tx.select().from(users).where(eq(users.id, row.userId)).limit(1);
    if (!user || user.status !== "active") {
      await tx
        .update(refreshTokens)
        .set({ revokedAt: now })
        .where(and(eq(refreshTokens.familyId, row.familyId), isNull(refreshTokens.revokedAt)));
      return { kind: "invalid" };
    }

    const session = await issueSession(tx, user, { persistent: row.persistent, familyId: row.familyId }, meta);
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now, replacedById: session.refreshTokenId })
      .where(eq(refreshTokens.id, row.id));
    return { kind: "ok", session };
  });

  if (outcome.kind === "ok") return outcome.session;
  if (outcome.kind === "race") throw unauthorized("REFRESH_RACE", "Session was just refreshed, retry with the new cookie");
  throw unauthorized("INVALID_REFRESH_TOKEN", "Session expired, please sign in again");
}

export async function logout(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const [row] = await db
    .select({ familyId: refreshTokens.familyId })
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, sha256(rawToken)))
    .limit(1);
  if (!row) return;
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.familyId, row.familyId), isNull(refreshTokens.revokedAt)));
}

export async function getProfile(userId: string): Promise<UserDto> {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw unauthorized();
  return toUserDto(user);
}

export async function purgeExpiredTokens(): Promise<void> {
  const cutoff = new Date(Date.now() - 86_400_000);
  await db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, cutoff));
  await db.delete(invites).where(lt(invites.expiresAt, cutoff));
}
