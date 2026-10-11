import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./db/client.js";
import { logger } from "./lib/logger.js";
import { purgeExpiredTokens } from "./modules/auth/auth.service.js";
import { closePastReservations } from "./modules/reservations/reservations.maintenance.js";

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "API listening");
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

const closeTimer = setInterval(runCloseJob, 300_000);
closeTimer.unref();
runCloseJob();

function runCloseJob(): void {
  closePastReservations().catch((error: unknown) => logger.error({ err: error }, "Closing past reservations failed"));
}

const cleanupTimer = setInterval(() => {
  purgeExpiredTokens().catch((error: unknown) => logger.error({ err: error }, "Token cleanup failed"));
}, 3_600_000);
cleanupTimer.unref();

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");

  const forceExit = setTimeout(() => {
    logger.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(() => {
    pool
      .end()
      .catch((error: unknown) => logger.error({ err: error }, "Error closing database pool"))
      .finally(() => process.exit(0));
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection");
});
process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "Uncaught exception");
  process.exit(1);
});
