import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { asyncHandler, getRouteParam } from "../../utils/http.js";

export const discoverRouter = Router();

discoverRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [topDiscussions, trendingReviews, newFinds, newsPosts, collections] =
      await Promise.all([
        prisma.forumPost.findMany({
          where: { moderationStatus: "active", category: { status: "approved" } },
          orderBy: [{ replies: { _count: "desc" } }, { updatedAt: "desc" }],
          take: 3,
          include: {
            author: { select: { id: true, displayName: true, avatarUrl: true } },
            category: true,
            _count: { select: { replies: true } }
          }
        }),
        prisma.review.findMany({
          where: { mediaItem: { pending: false } },
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            user: { select: { id: true, displayName: true, avatarUrl: true } },
            _count: { select: { likes: true } },
            mediaItem: {
              include: {
                _count: { select: { ratings: true, reviews: true, bookmarks: true } }
              }
            }
          }
        }),
        prisma.mediaItem.findMany({
          where: { pending: false },
          orderBy: { createdAt: "desc" },
          take: 10,
          include: {
            _count: { select: { ratings: true, reviews: true, bookmarks: true } }
          }
        }),
        prisma.newsPost.findMany({
          where: { status: "published" },
          orderBy: { publishedAt: "desc" },
          take: 5
        }),
        prisma.collection.findMany({
          where: { status: "published" },
          orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
          take: 6,
          include: {
            items: {
              where: { mediaItem: { pending: false } },
              orderBy: { sortOrder: "asc" },
              take: 10,
              include: {
                mediaItem: {
                  include: {
                    _count: { select: { ratings: true, reviews: true, bookmarks: true } }
                  }
                }
              }
            }
          }
        })
      ]);

    res.json({
      topDiscussions,
      trendingReviews: trendingReviews.map(({ _count, ...review }) => ({ ...review, likeCount: _count.likes, viewerLiked: false })),
      newFinds,
      newsPosts,
      collections
    });
  })
);

discoverRouter.get(
  "/collections/:identifier",
  asyncHandler(async (req, res) => {
    const identifier = getRouteParam(req, "identifier");
    const collection = await prisma.collection.findFirst({
      where: {
        status: "published",
        OR: [{ slug: identifier }, { id: identifier }]
      },
      include: {
        items: {
          where: { mediaItem: { pending: false } },
          orderBy: { sortOrder: "asc" },
          include: {
            mediaItem: {
              include: {
                _count: { select: { ratings: true, reviews: true, bookmarks: true } }
              }
            }
          }
        }
      }
    });

    if (!collection) {
      res.status(404).json({ error: "Collection not found" });
      return;
    }

    res.json({ collection });
  })
);
