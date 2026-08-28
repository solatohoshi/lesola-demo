import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam } from "../../utils/http.js";
import { optionalNullableHttpUrlSchema } from "../../utils/validation.js";

export const adminCommunityRouter = Router();

adminCommunityRouter.use(requireAuth, requireCapability("community:manage"));

const moderationSchema = z.object({
  moderationStatus: z.enum(["active", "hidden", "removed"])
});

const groupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().optional(),
  avatarUrl: optionalNullableHttpUrlSchema,
  status: z.enum(["approved", "pending", "rejected"]).default("approved")
});

adminCommunityRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const groups = await prisma.forumCategory.findMany({
      orderBy: [{ status: "asc" }, { name: "asc" }],
      include: {
        suggestedBy: { select: { id: true, displayName: true } },
        followers: {
          orderBy: { createdAt: "asc" },
          select: { user: { select: { id: true, displayName: true, avatarUrl: true } } }
        },
        _count: { select: { posts: { where: { moderationStatus: "active" } }, followers: true } }
      }
    });
    const replyCounts = await Promise.all(groups.map((group) => prisma.forumReply.count({
      where: { moderationStatus: "active", post: { categoryId: group.id, moderationStatus: "active" } }
    })));
    res.json({ groups: groups.map((group, index) => ({ ...group, _count: { ...group._count, replies: replyCounts[index] } })) });
  })
);

adminCommunityRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = groupSchema.parse(req.body);
    const group = await prisma.forumCategory.create({ data: { ...input, suggestedById: null } });
    res.status(201).json({ group });
  })
);

adminCommunityRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = groupSchema.partial().parse(req.body);
    const group = await prisma.forumCategory.update({
      where: { id: getRouteParam(req, "id") },
      data: input
    });
    res.json({ group });
  })
);

adminCommunityRouter.get(
  "/posts",
  asyncHandler(async (_req, res) => {
    const posts = await prisma.forumPost.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        author: { select: { id: true, displayName: true } },
        category: true,
        _count: { select: { replies: true } }
      }
    });

    res.json({ posts });
  })
);

adminCommunityRouter.patch(
  "/posts/:id",
  asyncHandler(async (req, res) => {
    const input = moderationSchema.parse(req.body);
    const post = await prisma.forumPost.update({
      where: { id: getRouteParam(req, "id") },
      data: { moderationStatus: input.moderationStatus },
      include: {
        author: { select: { id: true, displayName: true } },
        category: true,
        _count: { select: { replies: true } }
      }
    });

    res.json({ post });
  })
);

adminCommunityRouter.get(
  "/replies",
  asyncHandler(async (_req, res) => {
    const replies = await prisma.forumReply.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        author: { select: { id: true, displayName: true } },
        post: { select: { id: true, title: true, categoryId: true } }
      }
    });

    res.json({ replies });
  })
);

adminCommunityRouter.patch(
  "/replies/:id",
  asyncHandler(async (req, res) => {
    const input = moderationSchema.parse(req.body);
    const reply = await prisma.forumReply.update({
      where: { id: getRouteParam(req, "id") },
      data: { moderationStatus: input.moderationStatus },
      include: {
        author: { select: { id: true, displayName: true } },
        post: { select: { id: true, title: true, categoryId: true } }
      }
    });

    res.json({ reply });
  })
);
