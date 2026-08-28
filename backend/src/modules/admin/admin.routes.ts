import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireCapability("users:manage"));

adminRouter.get(
  "/overview",
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const sevenDaysAgo = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 7);
    const [totalMedia, pendingSubmissions, totalUsers, newUsers7d, visitorsToday, newsPosts, forumPosts, forumReplies, recentReviews] = await Promise.all([
      prisma.mediaItem.count({ where: { pending: false } }),
      prisma.mediaItem.count({ where: { pending: true } }),
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
      prisma.dailyVisitor.count({ where: { visitedOn: today } }),
      prisma.newsPost.count(),
      prisma.forumPost.count({ where: { moderationStatus: "active", category: { status: "approved" } } }),
      prisma.forumReply.count({
        where: { moderationStatus: "active", post: { moderationStatus: "active", category: { status: "approved" } } }
      }),
      prisma.review.count({
        where: {
          createdAt: {
            gte: sevenDaysAgo
          }
        }
      })
    ]);

    res.set("Cache-Control", "private, no-store").json({
      overview: {
        totalMedia,
        pendingSubmissions,
        totalUsers,
        newUsers7d,
        visitorsToday,
        newsPosts,
        forumPosts,
        forumReplies,
        recentReviews,
        updatedAt: now.toISOString()
      }
    });
  })
);

adminRouter.get(
  "/reviews",
  asyncHandler(async (_req, res) => {
    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: { select: { id: true, displayName: true, email: true } },
        mediaItem: { select: { id: true, title: true, type: true, coverImageUrl: true } }
      }
    });
    res.json({ reviews });
  })
);

adminRouter.get(
  "/audit-logs",
  asyncHandler(async (req, res) => {
    const query = z.object({
      cursor: z.string().min(1).optional(),
      limit: z.coerce.number().int().positive().max(100).default(50)
    }).parse(req.query);
    const logs = await prisma.auditLog.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: { actor: { select: { id: true, displayName: true, email: true, role: true } } }
    });
    res.json({ logs, nextCursor: logs.length === query.limit ? logs.at(-1)?.id ?? null : null });
  })
);

adminRouter.patch(
  "/reviews/:id",
  asyncHandler(async (req, res) => {
    const { body } = z.object({ body: z.string().trim().min(1).max(4000) }).parse(req.body);
    const id = getRouteParam(req, "id");
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new HttpError(404, "Review not found");
    const review = await prisma.review.update({ where: { id }, data: { body } });
    res.json({ review });
  })
);

adminRouter.delete(
  "/reviews/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new HttpError(404, "Review not found");
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { linkReviewId: id } }),
      prisma.review.delete({ where: { id } })
    ]);
    res.status(204).end();
  })
);
