import type { Role } from "../types/role";

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "/api";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
}

export interface SessionPayload {
  accessToken: string;
  expiresIn: number;
  user: AuthUser;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  /** Skip the bearer token and the refresh-on-401 retry (login, invites, public links). */
  anonymous?: boolean;
}

const SESSION_HINT_KEY = "toleena_signed_in";

/** Non-secret marker that this browser has signed in before, so a first visit skips the pointless refresh request. */
function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return true;
  }
}

function setSessionHint(present: boolean): void {
  try {
    if (present) localStorage.setItem(SESSION_HINT_KEY, "1");
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Storage unavailable: the hint is only an optimisation.
  }
}

let accessToken: string | null = null;
let refreshInFlight: Promise<SessionPayload | null> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
  setSessionHint(token !== null);
}

export function setSessionLostHandler(handler: (() => void) | null): void {
  onSessionLost = handler;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = `${BASE_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const payload = (await response.json()) as { error?: { code?: string; message?: string; details?: unknown } };
    return new ApiError(
      response.status,
      payload.error?.code ?? "HTTP_ERROR",
      payload.error?.message ?? response.statusText,
      payload.error?.details,
    );
  } catch {
    return new ApiError(response.status, "HTTP_ERROR", response.statusText || "Request failed");
  }
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (!options.anonymous && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    return await fetch(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "تعذر الاتصال بالخادم");
  }
}

async function attemptRefresh(): Promise<SessionPayload | null> {
  if (!hasSessionHint()) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await send("/auth/refresh", { method: "POST", anonymous: true });
    if (response.ok) return (await response.json()) as SessionPayload;
    const error = await parseError(response);
    // Another tab rotated the cookie a moment ago; the browser now holds the new one.
    if (error.code === "REFRESH_RACE" && attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }
    return null;
  }
  return null;
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<SessionPayload | null> {
  refreshInFlight ??= attemptRefresh()
    .then((session) => {
      setAccessToken(session?.accessToken ?? null);
      return session;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response = await send(path, options);

  if (response.status === 401 && !options.anonymous) {
    const session = await refreshSession();
    if (!session) {
      onSessionLost?.();
      throw await parseError(response);
    }
    response = await send(path, options);
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const NETWORK_MESSAGE = "تعذر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.";

const ERROR_MESSAGES: Record<string, string> = {
  NO_ACTIVE_PACKAGE: "يجب أن تبقى باقة واحدة على الأقل مفعّلة.",
  RESERVATION_CONFLICT: "يتعارض هذا الحجز مع حجز آخر في نفس الوقت.",
  DATE_IN_PAST: "لا يمكن أن يكون تاريخ الحجز في الماضي.",
  INVALID_PARTY_START: "يجب أن يبدأ الحفل بين 11:00 صباحًا و6:00 مساءً.",
  PACKAGE_INACTIVE: "هذه الباقة غير متاحة للحجز حاليًا.",
  DISCOUNT_EXCEEDS_PRICE: "لا يمكن أن يتجاوز الخصم سعر الحجز.",
  PAID_EXCEEDS_TOTAL: "لا يمكن أن يتجاوز المبلغ المدفوع إجمالي الحجز.",
  RESERVATION_FINISHED: "لا يمكن تعديل حجز منتهٍ.",
  RESERVATION_CLOSED: "استعد الحجز أولًا قبل تعديله.",
  RESERVATION_NOT_FOUND: "الحجز غير موجود.",
  DUPLICATE: "هذه القيمة مستخدمة بالفعل.",
  EMAIL_TAKEN: "هذا البريد الإلكتروني مستخدم بالفعل.",
  LAST_ADMIN: "لا يمكن إزالة آخر مسؤول في النظام.",
  CANNOT_DELETE_SELF: "لا يمكنك حذف حسابك بنفسك.",
  CANNOT_CHANGE_OWN_ROLE: "لا يمكنك تغيير صلاحيتك بنفسك.",
  RESERVATION_NOT_RESTORABLE: "يمكن استعادة الحجوزات الملغاة أو غير الحاضرة فقط.",
  FORBIDDEN: "ليست لديك صلاحية لتنفيذ هذا الإجراء.",
  RATE_LIMITED: "محاولات كثيرة. حاول مرة أخرى بعد قليل.",
  NETWORK_ERROR: NETWORK_MESSAGE,
};

/** A user-facing Arabic message for any thrown error. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "VALIDATION_ERROR") return "بيانات غير صالحة. راجع الحقول وحاول مرة أخرى.";
    return ERROR_MESSAGES[error.code] ?? (error.status >= 500 ? "حدث خطأ في الخادم. حاول مرة أخرى لاحقًا." : "تعذر إتمام العملية.");
  }
  return "حدث خطأ غير متوقع.";
}
