import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { auditPrivilegedMutation } from "../../middleware/audit.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { reportLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";

export const reportsRouter = Router();

const createReportSchema = z.object({
  targetType: z.enum(["FORUM_POST", "FORUM_REPLY", "REVIEW", "MEDIA_ITEM"]),
  targetId: z.string().min(1),
  reason: z.string().min(3).max(1000),
});

type ReportTargetType = z.infer<typeof createReportSchema>["targetType"];

async function findReportTarget(targetType: ReportTargetType, targetId: string) {
  if (targetType === "FORUM_POST") {
    return prisma.forumPost.findFirst({
      where: { id: targetId, moderationStatus: "active" },
      select: { id: true, title: true, body: true, moderationStatus: true, author: { select: { id: true, displayName: true } } }
    });
  }
  if (targetType === "FORUM_REPLY") {
    return prisma.forumReply.findFirst({
      where: { id: targetId, moderationStatus: "active", post: { moderationStatus: "active" } },
      select: { id: true, body: true, moderationStatus: true, author: { select: { id: true, displayName: true } }, post: { select: { id: true, title: true } } }
    });
  }
  if (targetType === "REVIEW") {
    return prisma.review.findFirst({
      where: { id: targetId, mediaItem: { pending: false } },
      select: { id: true, body: true, user: { select: { id: true, displayName: true } }, mediaItem: { select: { id: true, title: true, type: true } } }
    });
  }
  return prisma.mediaItem.findFirst({
    where: { id: targetId, pending: false },
    select: { id: true, title: true, type: true, coverImageUrl: true }
  });
}

reportsRouter.post(
  "/",
  requireAuth,
  reportLimiter,
  asyncHandler(async (req, res) => {
    const input = createReportSchema.parse(req.body);

    const target = await findReportTarget(input.targetType, input.targetId);
    if (!target) throw new HttpError(404, "Report target not found");

    const existing = await prisma.report.findFirst({
      where: {
        reporterId: req.user!.id,
        targetType: input.targetType,
        targetId: input.targetId,
      },
    });

    if (existing) {
      throw new HttpError(409, "You have already reported this item.");
    }

    let report;
    try {
      report = await prisma.report.create({
        data: {
          reporterId: req.user!.id,
          targetType: input.targetType,
          targetId: input.targetId,
          reason: input.reason,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new HttpError(409, "You have already reported this item.");
      }
      throw error;
    }

    res.status(201).json({ report });
  })
);

reportsRouter.get(
  "/",
  requireAuth,
  requireCapability("reports:moderate"),
  asyncHandler(async (_req, res) => {
    const reports = await prisma.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        reporter: { select: { id: true, displayName: true } },
      },
    });

    const resolved = await Promise.all(reports.map(async (report) => ({
      ...report,
      target: await findReportTarget(report.targetType, report.targetId)
    })));

    res.json({ reports: resolved });
  })
);

reportsRouter.patch(
  "/:id",
  requireAuth,
  requireCapability("reports:moderate"),
  auditPrivilegedMutation,
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(["REVIEWED", "DISMISSED"]) }).parse(req.body);

    const report = await prisma.report.update({
      where: { id: getRouteParam(req, "id") },
      data: { status },
    });

    res.json({ report });
  })
);
