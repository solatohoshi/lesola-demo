import cors from "cors";
import type { CorsOptions } from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { metricsHandler, requestObservability } from "./middleware/observability.js";
import { authLimiter, generalLimiter } from "./middleware/rate-limits.js";
import { apiRouter } from "./routes/index.js";
import { ensureUploadsStorageReady, uploadsRoot } from "./utils/uploads.js";

export function createApp() {
  const app = express();
  if (env.NODE_ENV === "production") app.set("trust proxy", 1);

  const allowedOrigins = env.CORS_ORIGIN.split(",").map((origin) => origin.trim());
  const corsOptions: CorsOptions = {
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    }
  };

  app.use(helmet());
  app.use(requestObservability);
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "1mb" }));
  if (env.NODE_ENV !== "production") app.use(morgan("dev"));
  app.use("/uploads", express.static(uploadsRoot, {
    fallthrough: false,
    maxAge: env.NODE_ENV === "production" ? "7d" : 0,
    setHeaders(response) {
      response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    }
  }));
  app.use("/api", generalLimiter);
  app.use("/api/auth", authLimiter);

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "lesola-backend" });
  });

  app.get("/health/live", (_req, res) => {
    res.json({ status: "ok", service: "lesola-backend" });
  });

  app.get("/health/ready", async (_req, res) => {
    const [database, uploads] = await Promise.allSettled([
      prisma.$queryRaw`SELECT 1`,
      ensureUploadsStorageReady()
    ]);
    if (database.status === "fulfilled" && uploads.status === "fulfilled") {
      res.json({ status: "ready", service: "lesola-backend", database: "ok", uploads: "ok" });
      return;
    }
    res.status(503).json({
      status: "not_ready",
      service: "lesola-backend",
      database: database.status === "fulfilled" ? "ok" : "unavailable",
      uploads: uploads.status === "fulfilled" ? "ok" : "unavailable"
    });
  });

  app.get("/metrics", metricsHandler);

  app.use("/api", apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
