import { RedisStore } from "rate-limit-redis";
import { createClient, type RedisClientType } from "redis";
import { env } from "./env.js";

let client: RedisClientType | undefined;
let connection: Promise<RedisClientType> | undefined;

async function connectedClient() {
  if (!env.RATE_LIMIT_REDIS_URL) throw new Error("RATE_LIMIT_REDIS_URL is not configured");
  if (!client) {
    client = createClient({ url: env.RATE_LIMIT_REDIS_URL });
    client.on("error", (error) => {
      console.error(JSON.stringify({ level: "error", event: "rate_limit_redis_error", message: error.message }));
    });
  }
  connection ??= client.connect().then(() => client!);
  return connection;
}

export function createRateLimitStore(prefix: string) {
  if (!env.RATE_LIMIT_REDIS_URL) return undefined;
  return new RedisStore({
    prefix: `lesola:rate-limit:${prefix}:`,
    sendCommand: async (...args: string[]) => (await connectedClient()).sendCommand(args)
  });
}

export async function closeRateLimitStore() {
  if (!client?.isOpen) return;
  await client.quit();
  client = undefined;
  connection = undefined;
}
