import pg from "pg";
import { config } from "./config.js";

const dbUrl = new URL(config.databaseUrl);
const dbHost = `${dbUrl.hostname}:${dbUrl.port || 5432}/${dbUrl.pathname.slice(1)}`;
const pool = new pg.Pool({ connectionString: config.databaseUrl });

let connected = false;
let totalConnections = 0;

pool.on("connect", () => {
  totalConnections++;
  console.log(`[db] Pool client connected (total: ${totalConnections}, pool: ${pool.totalCount})`);
});

pool.on("acquire", () => {
  if (!connected) {
    connected = true;
    console.log(`[db] Connection restored`);
  }
});

pool.on("remove", () => {
  console.log(`[db] Pool client removed (pool: ${pool.totalCount})`);
});

pool.on("error", (err: Error) => {
  connected = false;
  console.error(`[db] Pool error: ${err.message}`);
});

export async function connectWithRetry(
  maxRetries = parseInt(process.env.DB_CONNECT_RETRIES ?? "30", 10),
  delayMs = parseInt(process.env.DB_CONNECT_DELAY_MS ?? "2000", 10),
): Promise<boolean> {
  console.log(`[db] Connecting to ${dbHost} (max ${maxRetries} attempts, ${delayMs}ms interval)`);
  for (let i = 1; i <= maxRetries; i++) {
    try {
      const client = await pool.connect();
      client.release();
      connected = true;
      console.log(`[db] Connected (attempt ${i}/${maxRetries})`);
      return true;
    } catch (err) {
      console.warn(
        `[db] Attempt ${i}/${maxRetries} failed: ${(err as Error).message}`,
      );
      if (i < maxRetries) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  console.error(`[db] All ${maxRetries} connection attempts exhausted`);
  return false;
}

export async function healthCheck(): Promise<{
  connected: boolean;
  latencyMs: number;
}> {
  if (!connected) return { connected: false, latencyMs: 0 };
  try {
    const start = performance.now();
    await pool.query("SELECT 1");
    return { connected: true, latencyMs: Math.round((performance.now() - start) * 10) / 10 };
  } catch {
    connected = false;
    console.warn(`[db] Health check failed — marking as disconnected`);
    return { connected: false, latencyMs: 0 };
  }
}

export function isConnected(): boolean {
  return connected;
}

export function getPool(): pg.Pool {
  return pool;
}
