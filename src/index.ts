import { config } from "./config.js";
import * as db from "./db.js";
import * as redis from "./redis.js";
import { createApp } from "./server.js";

async function main(): Promise<void> {
  console.log(`[pulse] Starting Pulse Dashboard (pid: ${process.pid}, node: ${process.version})`);

  const pgConnected = await db.connectWithRetry();
  if (!pgConnected) {
    console.warn("[pulse] PostgreSQL unavailable — running in degraded mode");
  }

  const redisConnected = await redis.connectWithRetry();
  if (!redisConnected) {
    console.warn("[pulse] Redis unavailable — running in degraded mode");
  }

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`[pulse] Server listening on port ${config.port}`);
    console.log(`[pulse] Services: PG=${pgConnected ? "OK" : "DEGRADED"} Redis=${redisConnected ? "OK" : "DEGRADED"}`);
    console.log(`[pulse] Dashboard: http://localhost:${config.port}`);
  });
}

process.on("SIGTERM", () => {
  console.log("[pulse] Received SIGTERM — shutting down gracefully");
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("[pulse] Received SIGINT — shutting down");
  process.exit(0);
});

process.on("uncaughtException", (err) => {
  console.error(`[pulse] Uncaught exception: ${err.message}`, err.stack);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error(`[pulse] Unhandled rejection:`, reason);
});

main().catch((err) => {
  console.error("[pulse] Fatal error:", err);
  process.exit(1);
});
