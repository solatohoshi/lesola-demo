import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { interactionLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";

export const ratingsRouter = Router();

const ratingSchema = z.object({
  mediaItemId: z.string().min(1),
  score: z.number().int().min(1).max(5),
  reviewBody: z.string().min(1).max(4000).optional()
});

const reviewBodySchema = z.object({
  body: z.string().trim().min(1).max(4000)
});

ratingsRouter.put(
  "/",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const input = ratingSchema.parse(req.body);
    const mediaItem = await prisma.mediaItem.findFirst({
      where: { id: input.mediaItemId, pending: false },
      select: { id: true }
    });
    if (!mediaItem) throw new HttpError(404, "Media item not found");

    const { rating, review } = await prisma.$transaction(async (tx) => {
      const rating = await tx.rating.upsert({
        where: { userId_mediaItemId: { userId: req.user!.id, mediaItemId: input.mediaItemId } },
        update: { score: input.score },
        create: { score: input.score, userId: req.user!.id, mediaItemId: input.mediaItemId }
      });
      const review = input.reviewBody ? await tx.review.upsert({
        where: { userId_mediaItemId: { userId: req.user!.id, mediaItemId: input.mediaItemId } },
        update: { body: input.reviewBody },
        create: { body: input.reviewBody, userId: req.user!.id, mediaItemId: input.mediaItemId }
      }) : null;
      return { rating, review };
    });

    res.json({ rating, review });
  })
);

ratingsRouter.patch(
  "/:mediaItemId/review",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const mediaItemId = getRouteParam(req, "mediaItemId");
    const input = reviewBodySchema.parse(req.body);

    const existing = await prisma.review.findUnique({
      where: { userId_mediaItemId: { userId: req.user!.id, mediaItemId } }
    });
    if (!existing) {
      throw new HttpError(404, "Review not found");
    }

    const review = await prisma.review.update({
      where: { userId_mediaItemId: { userId: req.user!.id, mediaItemId } },
      data: { body: input.body }
    });

    res.json({ review });
  })
);

ratingsRouter.delete(
  "/:mediaItemId/review",
  requireAuth,
  asyncHandler(async (req, res) => {
    const mediaItemId = getRouteParam(req, "mediaItemId");
    const reviews = await prisma.review.findMany({ where: { userId: req.user!.id, mediaItemId }, select: { id: true } });
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { linkReviewId: { in: reviews.map((review) => review.id) } } }),
      prisma.review.deleteMany({ where: { userId: req.user!.id, mediaItemId } })
    ]);

    res.json({ ok: true });
  })
);

ratingsRouter.put(
  "/reviews/:reviewId/like",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const reviewId = getRouteParam(req, "reviewId");
    const review = await prisma.review.findFirst({
      where: { id: reviewId, mediaItem: { pending: false } },
      include: {
        user: { select: { id: true, notifyReviewLikes: true } },
        mediaItem: { select: { id: true, title: true } }
      }
    });
    if (!review) throw new HttpError(404, "Review not found");
    if (review.userId === req.user!.id) throw new HttpError(400, "You cannot like your own review");

    const existing = await prisma.reviewLike.findUnique({
      where: { userId_reviewId: { userId: req.user!.id, reviewId } }
    });
    if (!existing) {
      await prisma.$transaction(async (tx) => {
        await tx.reviewLike.create({ data: { userId: req.user!.id, reviewId } });
        if (review.user.notifyReviewLikes) {
          await tx.notification.create({
            data: {
              userId: review.userId,
              type: "REVIEW_LIKED",
              message: `${req.user!.displayName} liked your review of ${review.mediaItem.title}.`,
              linkMediaItemId: review.mediaItemId,
              linkReviewId: review.id,
              actorUserId: req.user!.id
            }
          });
        }
      });
    }

    const likeCount = await prisma.reviewLike.count({ where: { reviewId } });
    res.json({ liked: true, likeCount });
  })
);

ratingsRouter.delete(
  "/reviews/:reviewId/like",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const reviewId = getRouteParam(req, "reviewId");
    await prisma.$transaction([
      prisma.reviewLike.deleteMany({ where: { userId: req.user!.id, reviewId } }),
      prisma.notification.deleteMany({ where: { type: "REVIEW_LIKED", linkReviewId: reviewId, actorUserId: req.user!.id } })
    ]);
    const likeCount = await prisma.reviewLike.count({ where: { reviewId } });
    res.json({ liked: false, likeCount });
  })
);
