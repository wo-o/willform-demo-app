import express from "express";
import type { Request, Response, NextFunction } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import healthRouter from "./routes/health.js";
import infoRouter from "./routes/info.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(): express.Express {
  const app = express();

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    next();
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === "/health" || req.path.startsWith("/assets") || req.method === "OPTIONS") {
      return next();
    }
    const start = performance.now();
    res.on("finish", () => {
      const duration = Math.round((performance.now() - start) * 10) / 10;
      console.log(`[http] ${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
    });
    next();
  });

  app.use(express.static(path.join(__dirname, "..", "public")));

  app.use(express.json());
  app.use(healthRouter);
  app.use(infoRouter);
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(`[server] Unhandled error: ${err.message}`, err.stack);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
