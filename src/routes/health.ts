import { Router } from "express";
import * as db from "../db.js";
import * as redis from "../redis.js";

const router = Router();
const startTime = Date.now();

router.get("/health", async (_req, res) => {
  const [pgHealth, redisHealth] = await Promise.all([
    db.healthCheck(),
    redis.healthCheck(),
  ]);

  const status =
    pgHealth.connected && redisHealth.connected ? "healthy" : "degraded";

  res.json({
    status,
    services: {
      postgres: pgHealth,
      redis: redisHealth,
    },
    uptime: Math.floor((Date.now() - startTime) / 1000),
  });
});

export default router;
