import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { closeRateLimitStore } from "./config/rate-limit-store.js";
import { ensureUploadsStorageReady, uploadsRoot } from "./utils/uploads.js";
import { startOutboxWorker } from "./workers/outbox.js";

await ensureUploadsStorageReady();
console.log(JSON.stringify({ level: "info", event: "uploads_storage_ready", path: uploadsRoot }));

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`LESOLA backend listening on http://localhost:${env.PORT}`);
});
const stopOutboxWorker = startOutboxWorker(env.OUTBOX_POLL_MS, env.OUTBOX_BATCH_SIZE);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  stopOutboxWorker();
  console.log(JSON.stringify({ level: "info", event: "shutdown_started", signal }));
  const forceExit = setTimeout(() => {
    console.error(JSON.stringify({ level: "error", event: "shutdown_timeout", signal }));
    process.exit(1);
  }, 10_000);
  forceExit.unref();
  server.close(async (error) => {
    await Promise.all([
      prisma.$disconnect().catch(() => undefined),
      closeRateLimitStore().catch(() => undefined)
    ]);
    clearTimeout(forceExit);
    if (error) {
      console.error(JSON.stringify({ level: "error", event: "shutdown_failed", signal, message: error.message }));
      process.exit(1);
    }
    console.log(JSON.stringify({ level: "info", event: "shutdown_complete", signal }));
    process.exit(0);
  });
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
