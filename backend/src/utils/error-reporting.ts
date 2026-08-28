import { env } from "../config/env.js";

export function reportUnhandledError(error: unknown, context: { requestId?: string; method: string; path: string }) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  console.error(JSON.stringify({ level: "error", event: "unhandled_error", ...context, message, stack }));

  if (!env.ERROR_REPORTING_WEBHOOK_URL) return;
  void fetch(env.ERROR_REPORTING_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ service: "lesola-backend", environment: env.NODE_ENV, ...context, message, stack }),
    signal: AbortSignal.timeout(5_000)
  }).catch(() => undefined);
}
