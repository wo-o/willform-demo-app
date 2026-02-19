import { Router } from "express";
import { accessSync } from "node:fs";
import { hostname as osHostname } from "node:os";

const router = Router();
const startedAt = new Date().toISOString();

function detectEnvironment(): string {
  if (process.env.KUBERNETES_SERVICE_HOST) return "Kubernetes";
  try {
    accessSync("/.dockerenv");
    return "Docker";
  } catch {
    // Fallback: Docker container hostnames are 12-char hex strings
    const h = process.env.HOSTNAME || "";
    if (/^[0-9a-f]{12,}$/.test(h)) return "Docker";
    return "Local";
  }
}

router.get("/api/info", (_req, res) => {
  res.json({
    hostname: process.env.HOSTNAME || osHostname(),
    nodeVersion: process.version,
    environment: detectEnvironment(),
    namespace: process.env.POD_NAMESPACE || null,
    podName: process.env.POD_NAME || null,
    image: process.env.APP_IMAGE || null,
    startedAt,
    memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
  });
});

export default router;
