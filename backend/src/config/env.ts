import { DateTime } from "luxon";
import { z } from "zod";

const flag = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const origin = z.string().transform((value, ctx) => {
  try {
    const parsed = new URL(value.trim());
    if (parsed.origin === "null") throw new Error("opaque origin");
    return parsed.origin;
  } catch {
    ctx.addIssue({ code: "custom", message: `"${value}" is not a valid origin` });
    return z.NEVER;
  }
});

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must start with postgres://"),
    DATABASE_SSL: flag,
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    JWT_ACCESS_SECRET: z.string().min(32, "must be at least 32 characters"),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TTL_REMEMBER_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    REFRESH_TTL_SESSION_HOURS: z.coerce.number().int().min(1).max(72).default(12),
    INVITE_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
    RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
    MAX_FAILED_LOGINS: z.coerce.number().int().min(3).max(20).default(5),
    LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    CORS_ORIGINS: z
      .string()
      .min(1)
      .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean))
      .pipe(z.array(origin).min(1)),
    COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
    COOKIE_DOMAIN: z
      .string()
      .optional()
      .transform((value) => (value && value.trim() !== "" ? value.trim() : undefined)),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
    APP_TIMEZONE: z
      .string()
      .default("Asia/Amman")
      .refine((zone) => DateTime.local().setZone(zone).isValid, "must be a valid IANA time zone"),
    APP_URL: z.string().url().optional().transform((value) => value?.replace(/\/$/, "")),
    SMTP_HOST: z.string().optional().transform((value) => (value && value.trim() !== "" ? value.trim() : undefined)),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: flag,
    SMTP_USER: z.string().optional().transform((value) => (value && value.trim() !== "" ? value : undefined)),
    SMTP_PASS: z.string().optional().transform((value) => (value && value !== "" ? value : undefined)),
    MAIL_FROM: z.string().optional().transform((value) => (value && value.trim() !== "" ? value.trim() : undefined)),
    PASSWORD_RESET_COOLDOWN_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  })
  .superRefine((value, ctx) => {
    if (value.COOKIE_SAME_SITE === "none" && value.NODE_ENV !== "production") {
      ctx.addIssue({ code: "custom", path: ["COOKIE_SAME_SITE"], message: "none requires NODE_ENV=production (secure cookies)" });
    }
    if (value.NODE_ENV === "production") {
      for (const key of ["APP_URL", "SMTP_HOST", "MAIL_FROM"] as const) {
        if (!value[key]) ctx.addIssue({ code: "custom", path: [key], message: "is required in production (account emails)" });
      }
    }
    if (Boolean(value.SMTP_USER) !== Boolean(value.SMTP_PASS)) {
      ctx.addIssue({ code: "custom", path: ["SMTP_USER"], message: "SMTP_USER and SMTP_PASS must be set together" });
    }
    if (value.NODE_ENV === "production" && /change-me|secret|password/i.test(value.JWT_ACCESS_SECRET)) {
      ctx.addIssue({ code: "custom", path: ["JWT_ACCESS_SECRET"], message: "looks like a placeholder; generate a random secret" });
    }
  });

function load() {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }
  return result.data;
}

const loaded = load();

export const env = { ...loaded, APP_URL: loaded.APP_URL ?? loaded.CORS_ORIGINS[0]! };
export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
