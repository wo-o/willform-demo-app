import { Redis } from "ioredis";
import { config } from "./config.js";

const redisHost = new URL(config.redisUrl).hostname;
const client = new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 3 });

let connected = false;

client.on("connect", () => {
  console.log(`[redis] Connection established (${redisHost})`);
});

client.on("ready", () => {
  connected = true;
  console.log(`[redis] Ready to accept commands`);
});

client.on("close", () => {
  const wasConnected = connected;
  connected = false;
  if (wasConnected) {
    console.warn(`[redis] Connection closed (${redisHost})`);
  }
});

client.on("reconnecting", (delay: number) => {
  console.log(`[redis] Reconnecting in ${delay}ms...`);
});

client.on("error", (err: Error) => {
  console.error(`[redis] Error: ${err.message}`);
});

client.on("end", () => {
  connected = false;
  console.warn(`[redis] Connection ended — no more reconnects`);
});

export async function connectWithRetry(
  maxRetries = parseInt(process.env.REDIS_CONNECT_RETRIES ?? "30", 10),
  delayMs = parseInt(process.env.REDIS_CONNECT_DELAY_MS ?? "2000", 10),
): Promise<boolean> {
  console.log(`[redis] Connecting to ${redisHost} (max ${maxRetries} attempts, ${delayMs}ms interval)`);
  for (let i = 1; i <= maxRetries; i++) {
    if (connected) {
      console.log(`[redis] Connected via background reconnect (during attempt ${i}/${maxRetries})`);
      return true;
    }
    try {
      await client.connect();
      connected = true;
      console.log(`[redis] Connected (attempt ${i}/${maxRetries})`);
      return true;
    } catch (err) {
      console.warn(
        `[redis] Attempt ${i}/${maxRetries} failed: ${(err as Error).message}`,
      );
      if (i < maxRetries) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  console.error(`[redis] All ${maxRetries} connection attempts exhausted`);
  return false;
}

export async function healthCheck(): Promise<{
  connected: boolean;
  latencyMs: number;
}> {
  if (!connected) return { connected: false, latencyMs: 0 };
  try {
    const start = performance.now();
    await client.ping();
    return { connected: true, latencyMs: Math.round((performance.now() - start) * 10) / 10 };
  } catch {
    connected = false;
    console.warn(`[redis] Health check failed — marking as disconnected`);
    return { connected: false, latencyMs: 0 };
  }
}

export function isConnected(): boolean {
  return connected;
}

export function getClient(): Redis {
  return client;
}
