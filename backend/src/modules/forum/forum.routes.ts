import { Router } from "express";
import { Prisma } from "@prisma/client";
import express from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { communityWriteLimiter, uploadLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";
import { acceptedImageContentTypes, validateImageUpload } from "../../utils/image-upload.js";
import { sanitizeRichContent } from "../../utils/rich-content.js";
import { storeImageUpload } from "../../utils/store-image-upload.js";
import { env } from "../../config/env.js";

export const forumRouter = Router();

const createPostSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().min(3).max(120),
  body: z.string().min(1).max(100000)
});

const createReplySchema = z.object({
  body: z.string().min(1).max(5000)
});

const updatePostSchema = z.object({
  title: z.string().min(3).max(120),
  body: z.string().min(1).max(100000)
});

const suggestGroupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().optional()
});

forumRouter.post(
  "/assets",
  requireAuth,
  uploadLimiter,
  express.raw({ type: acceptedImageContentTypes, limit: env.IMAGE_UPLOAD_MAX_BYTES }),
  asyncHandler(async (req, res) => {
    const upload = await validateImageUpload(req.body, req.headers["content-type"]);
    const stored = await storeImageUpload(req.user!.id, "groups", upload);
    res.status(201).json({ url: stored.url });
  })
);

forumRouter.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const categories = await prisma.forumCategory.findMany({
      where: { status: "approved" },
      orderBy: { name: "asc" },
      include: { _count: { select: { posts: { where: { moderationStatus: "active" } }, followers: true } } }
    });

    const replyRows = await prisma.$queryRaw<Array<{ categoryId: string; replies: bigint }>>(Prisma.sql`
      SELECT post."categoryId" AS "categoryId", COUNT(reply.id) AS replies
      FROM "ForumPost" post
      JOIN "ForumReply" reply ON reply."postId" = post.id
      WHERE post."moderationStatus" = 'active' AND reply."moderationStatus" = 'active'
      GROUP BY post."categoryId"
    `);
    const replyCounts = new Map(replyRows.map((row) => [row.categoryId, Number(row.replies)]));

    res.json({
      categories: categories.map((category) => ({
        ...category,
        _count: { ...category._count, replies: replyCounts.get(category.id) ?? 0 }
      }))
    });
  })
);

forumRouter.post(
  "/groups/suggestions",
  requireAuth,
  communityWriteLimiter,
  asyncHandler(async (req, res) => {
    const input = suggestGroupSchema.parse(req.body);
    const group = await prisma.forumCategory.create({
      data: {
        name: input.name,
        description: input.description || null,
        status: "pending",
        suggestedById: req.user!.id
      }
    });
    res.status(201).json({ group });
  })
);

forumRouter.get(
  "/groups/follows",
  requireAuth,
  asyncHandler(async (req, res) => {
    const follows = await prisma.groupFollow.findMany({
      where: { userId: req.user!.id },
      select: { categoryId: true }
    });
    res.json({ groupIds: follows.map((follow) => follow.categoryId) });
  })
);

forumRouter.get(
  "/groups/:id/followers",
  asyncHandler(async (req, res) => {
    const group = await prisma.forumCategory.findFirst({
      where: { id: getRouteParam(req, "id"), status: "approved" },
      select: {
        id: true,
        name: true,
        followers: {
          orderBy: { createdAt: "asc" },
          select: { user: { select: { id: true, displayName: true, avatarUrl: true } } }
        }
      }
    });
    if (!group) throw new HttpError(404, "Group not found");
    res.json({ group });
  })
);

forumRouter.put(
  "/groups/:id/follow",
  requireAuth,
  asyncHandler(async (req, res) => {
    const categoryId = getRouteParam(req, "id");
    const group = await prisma.forumCategory.findFirst({ where: { id: categoryId, status: "approved" }, select: { id: true } });
    if (!group) throw new HttpError(404, "Group not found");
    await prisma.groupFollow.upsert({
      where: { userId_categoryId: { userId: req.user!.id, categoryId } },
      update: {},
      create: { userId: req.user!.id, categoryId }
    });
    res.status(204).send();
  })
);

forumRouter.delete(
  "/groups/:id/follow",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.groupFollow.deleteMany({ where: { userId: req.user!.id, categoryId: getRouteParam(req, "id") } });
    res.status(204).send();
  })
);

forumRouter.get(
  "/posts",
  asyncHandler(async (req, res) => {
    const query = z.object({
      categoryId: z.string().min(1).optional(),
      cursor: z.string().min(1).optional(),
      limit: z.coerce.number().int().positive().max(50).default(30)
    }).parse(req.query);
    const posts = await prisma.forumPost.findMany({
      where: { categoryId: query.categoryId, moderationStatus: "active", category: { status: "approved" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        category: true,
        _count: { select: { replies: { where: { moderationStatus: "active" } } } }
      }
    });

    const hasMore = posts.length > query.limit;
    const page = posts.slice(0, query.limit);
    res.json({ posts: page, nextCursor: hasMore ? page.at(-1)?.id ?? null : null });
  })
);

forumRouter.post(
  "/posts",
  requireAuth,
  communityWriteLimiter,
  asyncHandler(async (req, res) => {
    const input = createPostSchema.parse(req.body);
    const group = await prisma.forumCategory.findFirst({ where: { id: input.categoryId, status: "approved" }, select: { id: true } });
    if (!group) throw new HttpError(404, "Group not found");
    const follow = await prisma.groupFollow.findUnique({
      where: { userId_categoryId: { userId: req.user!.id, categoryId: input.categoryId } },
      select: { id: true }
    });
    if (!follow) throw new HttpError(403, "Follow this group before starting a thread.");
    const post = await prisma.forumPost.create({
      data: {
        title: input.title,
        body: sanitizeRichContent(input.body),
        categoryId: input.categoryId,
        authorId: req.user!.id
      }
    });

    res.status(201).json({ post });
  })
);

forumRouter.patch(
  "/posts/:id",
  requireAuth,
  communityWriteLimiter,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const input = updatePostSchema.parse(req.body);
    const existing = await prisma.forumPost.findUnique({ where: { id }, select: { authorId: true } });
    if (!existing) throw new HttpError(404, "Thread not found");
    if (existing.authorId !== req.user!.id) throw new HttpError(403, "You can only edit your own threads.");
    const post = await prisma.forumPost.update({ where: { id }, data: { ...input, body: sanitizeRichContent(input.body) } });
    res.json({ post });
  })
);

forumRouter.delete(
  "/posts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const existing = await prisma.forumPost.findUnique({ where: { id }, select: { authorId: true } });
    if (!existing) throw new HttpError(404, "Thread not found");
    if (existing.authorId !== req.user!.id) throw new HttpError(403, "You can only delete your own threads.");
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { linkForumPostId: id } }),
      prisma.forumPost.delete({ where: { id } })
    ]);
    res.status(204).send();
  })
);

forumRouter.get(
  "/posts/:id",
  asyncHandler(async (req, res) => {
    const query = z.object({
      replyCursor: z.string().min(1).optional(),
      replyLimit: z.coerce.number().int().positive().max(100).default(50)
    }).parse(req.query);
    const post = await prisma.forumPost.findUnique({
      where: { id: getRouteParam(req, "id"), moderationStatus: "active", category: { status: "approved" } },
      include: {
        author: { select: { id: true, displayName: true, avatarUrl: true } },
        category: true,
        replies: {
          where: { moderationStatus: "active" },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          take: query.replyLimit + 1,
          ...(query.replyCursor ? { cursor: { id: query.replyCursor }, skip: 1 } : {}),
          include: { author: { select: { id: true, displayName: true, avatarUrl: true } } }
        }
      }
    });

    if (!post) {
      throw new HttpError(404, "Forum post not found");
    }

    const hasMoreReplies = post.replies.length > query.replyLimit;
    const replies = post.replies.slice(0, query.replyLimit);
    res.json({
      post: { ...post, replies },
      nextReplyCursor: hasMoreReplies ? replies.at(-1)?.id ?? null : null
    });
  })
);

forumRouter.post(
  "/posts/:id/replies",
  requireAuth,
  communityWriteLimiter,
  asyncHandler(async (req, res) => {
    const input = createReplySchema.parse(req.body);
    const postId = getRouteParam(req, "id");
    const post = await prisma.forumPost.findFirst({
      where: { id: postId, moderationStatus: "active", category: { status: "approved" } },
      include: { author: { select: { id: true, notifyThreadReplies: true } } }
    });
    if (!post) throw new HttpError(404, "Thread not found");
    const reply = await prisma.$transaction(async (tx) => {
      const created = await tx.forumReply.create({
        data: { body: sanitizeRichContent(input.body), postId, authorId: req.user!.id }
      });
      if (post.authorId !== req.user!.id && post.author.notifyThreadReplies) {
        await tx.notification.create({
          data: {
            userId: post.authorId,
            type: "THREAD_REPLIED",
            message: `${req.user!.displayName} replied to your thread “${post.title}”.`,
            linkForumPostId: post.id,
            actorUserId: req.user!.id
          }
        });
      }
      return created;
    });

    res.status(201).json({ reply });
  })
);

forumRouter.patch(
  "/replies/:id",
  requireAuth,
  communityWriteLimiter,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const input = createReplySchema.parse(req.body);
    const existing = await prisma.forumReply.findUnique({ where: { id }, select: { authorId: true } });
    if (!existing) throw new HttpError(404, "Reply not found");
    if (existing.authorId !== req.user!.id) throw new HttpError(403, "You can only edit your own replies.");
    const reply = await prisma.forumReply.update({ where: { id }, data: { body: sanitizeRichContent(input.body) } });
    res.json({ reply });
  })
);

forumRouter.delete(
  "/replies/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const existing = await prisma.forumReply.findUnique({ where: { id }, select: { authorId: true } });
    if (!existing) throw new HttpError(404, "Reply not found");
    if (existing.authorId !== req.user!.id) throw new HttpError(403, "You can only delete your own replies.");
    await prisma.forumReply.delete({ where: { id } });
    res.status(204).send();
  })
);
