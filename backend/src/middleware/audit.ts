import type { NextFunction, Request, Response } from "express";
import { prisma } from "../config/prisma.js";

const mutatingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function routeTarget(req: Request) {
  const routePath = typeof req.route?.path === "string" ? req.route.path : req.path;
  const targetType = `${req.baseUrl || "/api/admin"}${routePath}`.replace(/\/+/g, "/");
  const targetId = typeof req.params?.id === "string" ? req.params.id : null;
  return { targetType, targetId };
}

export function auditPrivilegedMutation(req: Request, res: Response, next: NextFunction) {
  if (!mutatingMethods.has(req.method)) {
    next();
    return;
  }

  res.once("finish", () => {
    if (res.statusCode < 200 || res.statusCode >= 400 || !req.user) return;
    const { targetType, targetId } = routeTarget(req);
    void prisma.auditLog.create({
      data: {
        actorId: req.user.id,
        action: `${req.method} ${targetType}`,
        targetType,
        targetId,
        requestId: typeof res.locals.requestId === "string" ? res.locals.requestId : null,
        metadata: { statusCode: res.statusCode }
      }
    }).catch((error: unknown) => {
      console.error("Failed to persist audit event", error instanceof Error ? error.message : "Unknown audit error");
    });
  });

  next();
}
