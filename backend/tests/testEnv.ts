export const TEST_DB_PORT = 54329;

export const TEST_ENV = {
  NODE_ENV: "test",
  DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${TEST_DB_PORT}/toleena_test`,
  JWT_ACCESS_SECRET: "test-only-access-secret-0123456789abcdef0123456789",
  CORS_ORIGINS: "http://localhost:5173",
  APP_TIMEZONE: "Asia/Amman",
  LOG_LEVEL: "silent",
  APP_URL: "http://localhost:5173",
  PASSWORD_RESET_COOLDOWN_SECONDS: "60",
  MAX_FAILED_LOGINS: "5",
  LOCKOUT_MINUTES: "15",
} as const;
