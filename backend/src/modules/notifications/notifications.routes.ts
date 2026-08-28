import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam } from "../../utils/http.js";

export const notificationsRouter = Router();

notificationsRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = z.object({
      cursor: z.string().min(1).optional(),
      limit: z.coerce.number().int().positive().max(100).default(50)
    }).parse(req.query);
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: query.limit + 1,
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {})
      }),
      prisma.notification.count({ where: { userId: req.user!.id, readAt: null } })
    ]);

    const hasMore = notifications.length > query.limit;
    const page = notifications.slice(0, query.limit);
    res.json({
      notifications: page,
      unreadCount,
      nextCursor: hasMore ? page.at(-1)?.id ?? null : null
    });
  })
);

const preferencesSchema = z.object({
  notifyReviewLikes: z.boolean().optional(),
  notifyThreadReplies: z.boolean().optional(),
  notifyNewArticles: z.boolean().optional()
});

const preferenceSelect = {
  notifyReviewLikes: true,
  notifyThreadReplies: true,
  notifyNewArticles: true
} as const;

notificationsRouter.get(
  "/preferences",
  requireAuth,
  asyncHandler(async (req, res) => {
    const preferences = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: preferenceSelect });
    res.json({ preferences });
  })
);

notificationsRouter.patch(
  "/preferences",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = preferencesSchema.parse(req.body);
    const preferences = await prisma.user.update({ where: { id: req.user!.id }, data: input, select: preferenceSelect });
    res.json({ preferences });
  })
);

notificationsRouter.patch(
  "/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, readAt: null },
      data: { readAt: new Date() },
    });

    res.json({ ok: true });
  })
);

notificationsRouter.patch(
  "/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    await prisma.notification.updateMany({
      where: { id, userId: req.user!.id },
      data: { readAt: new Date() },
    });

    res.json({ ok: true });
  })
);
