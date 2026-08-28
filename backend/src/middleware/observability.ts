import { randomUUID, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";

const requests = new Map<string, number>();
let inFlight = 0;
let totalDurationMs = 0;

export function requestObservability(req: Request, res: Response, next: NextFunction) {
  const startedAt = performance.now();
  const requestIdHeader = req.header("X-Request-Id");
  const requestId = requestIdHeader && /^[A-Za-z0-9._-]{8,128}$/.test(requestIdHeader) ? requestIdHeader : randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  inFlight += 1;

  res.once("finish", () => {
    inFlight = Math.max(0, inFlight - 1);
    const durationMs = performance.now() - startedAt;
    totalDurationMs += durationMs;
    const statusClass = `${Math.floor(res.statusCode / 100)}xx`;
    requests.set(statusClass, (requests.get(statusClass) ?? 0) + 1);
    if (env.NODE_ENV === "production") {
      console.log(JSON.stringify({
        level: "info",
        event: "http_request",
        requestId,
        method: req.method,
        path: req.originalUrl.split("?")[0],
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs),
        actorId: req.user?.id ?? null
      }));
    }
  });

  next();
}

function tokenMatches(header: string | undefined) {
  if (!env.METRICS_TOKEN) return env.NODE_ENV !== "production";
  const provided = header?.startsWith("Bearer ") ? header.slice(7) : "";
  const expectedBuffer = Buffer.from(env.METRICS_TOKEN);
  const providedBuffer = Buffer.from(provided);
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer);
}

export function metricsHandler(req: Request, res: Response) {
  if (!tokenMatches(req.header("Authorization"))) {
    res.status(401).json({ error: "Metrics authentication required" });
    return;
  }
  const lines = [
    "# HELP lesola_http_requests_total Completed HTTP requests by status class.",
    "# TYPE lesola_http_requests_total counter",
    ...["2xx", "3xx", "4xx", "5xx"].map((statusClass) => `lesola_http_requests_total{status_class="${statusClass}"} ${requests.get(statusClass) ?? 0}`),
    "# HELP lesola_http_requests_in_flight Current in-flight HTTP requests.",
    "# TYPE lesola_http_requests_in_flight gauge",
    `lesola_http_requests_in_flight ${inFlight}`,
    "# HELP lesola_http_request_duration_ms_total Total request duration in milliseconds.",
    "# TYPE lesola_http_request_duration_ms_total counter",
    `lesola_http_request_duration_ms_total ${Math.round(totalDurationMs)}`
  ];
  res.type("text/plain; version=0.0.4").send(`${lines.join("\n")}\n`);
}
