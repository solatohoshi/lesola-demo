import { createHmac } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { analyticsLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler } from "../../utils/http.js";

export const analyticsRouter = Router();

const visitSchema = z.object({
  visitorId: z.string().uuid()
});

function utcDay(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

analyticsRouter.post(
  "/visit",
  analyticsLimiter,
  asyncHandler(async (req, res) => {
    const { visitorId } = visitSchema.parse(req.body);
    const visitedOn = utcDay();
    const dayKey = visitedOn.toISOString().slice(0, 10);
    // Rotate the stored pseudonym each UTC day. This supports a daily unique
    // count without retaining an IP address or a linkable browser identifier.
    const visitorHash = createHmac("sha256", env.JWT_SECRET)
      .update(`${dayKey}:${visitorId}`)
      .digest("hex");

    await prisma.dailyVisitor.createMany({
      data: [{ visitedOn, visitorHash }],
      skipDuplicates: true
    });

    res.set("Cache-Control", "no-store").status(204).end();
  })
);
