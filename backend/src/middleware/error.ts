import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { reportUnhandledError } from "../utils/error-reporting.js";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "Validation failed",
      details: error.flatten()
    });
  }

  if (error instanceof HttpError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return res.status(409).json({ error: "A record with this value already exists" });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    return res.status(404).json({ error: "Record not found" });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
    return res.status(400).json({ error: "Referenced record does not exist" });
  }

  if (
    req.originalUrl.startsWith("/uploads/")
    && typeof error === "object"
    && error !== null
    && "code" in error
    && error.code === "ENOENT"
  ) {
    return res.status(404).json({ error: "Uploaded file not found" });
  }

  reportUnhandledError(error, {
    requestId: typeof res.locals.requestId === "string" ? res.locals.requestId : undefined,
    method: req.method,
    path: req.originalUrl.split("?")[0]
  });
  const message = env.NODE_ENV === "production" ? "Internal server error" : String(error);
  return res.status(500).json({ error: message });
}
