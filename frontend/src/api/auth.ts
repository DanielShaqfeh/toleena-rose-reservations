import { request, setAccessToken, type AuthUser, type SessionPayload } from "./client";

export async function login(email: string, password: string, rememberMe: boolean): Promise<AuthUser> {
  const session = await request<SessionPayload>("/auth/login", {
    method: "POST",
    body: { email: email.trim().toLowerCase(), password, rememberMe },
    anonymous: true,
  });
  setAccessToken(session.accessToken);
  return session.user;
}

export async function logout(): Promise<void> {
  try {
    await request<void>("/auth/logout", { method: "POST", anonymous: true });
  } finally {
    setAccessToken(null);
  }
}

export interface InviteInfo {
  purpose: "invite" | "reset";
  name: string;
  email: string;
  expiresAt: string;
}

export function describeInvite(token: string): Promise<InviteInfo> {
  return request<InviteInfo>(`/invites/${encodeURIComponent(token)}`, { anonymous: true });
}

export function acceptInvite(token: string, password: string): Promise<{ email: string }> {
  return request<{ email: string }>(`/invites/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    body: { password },
    anonymous: true,
  });
}

export async function requestPasswordReset(email: string): Promise<number> {
  const result = await request<{ expiresInMinutes: number }>("/auth/forgot-password", {
    method: "POST",
    body: { email: email.trim().toLowerCase() },
    anonymous: true,
  });
  return result.expiresInMinutes;
}
