import { Router } from "express";
import bcrypt from "bcryptjs";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";
import { validateImageUpload } from "../../utils/image-upload.js";
import { interactionLimiter } from "../../middleware/rate-limits.js";
import { uploadsRoot } from "../../utils/uploads.js";

export const usersRouter = Router();

// Shared shape returned to the client for the signed-in user.
const userProfileSelect = {
  id: true,
  email: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  profileBackgroundUrl: true,
  interests: true,
  isProfilePrivate: true,
  showActivity: true,
  role: true,
  updatedAt: true
} as const;

// Keep activity responses on the stable public media shape. Using `include: true`
// makes Prisma select every scalar field known to the generated client, which can
// break this route when a long-running dev process still has an older client
// loaded after a field-removal migration.
const activityMediaItemSelect = {
  id: true,
  type: true,
  title: true,
  creator: true,
  description: true,
  coverImageUrl: true,
  externalUrl: true,
  releaseYear: true,
  runtimeMinutes: true,
  completedSeasons: true,
  prominence: true,
  tags: true,
  representationTags: true,
  toneTags: true,
  whereToWatch: true,
  country: true,
  pending: true,
  createdAt: true,
  updatedAt: true
} as const;

// Accept a processed data URL from the client or an existing remote image URL.
const profileImageSchema = (label: string, maxLength: number) => z
  .string()
  .max(maxLength, `${label} image is too large`)
  .refine(
    (value) => /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) || /^https?:\/\//.test(value),
    `${label} must be an uploaded image or an http(s) URL`
  )
  .nullable()
  .optional();

const avatarSchema = profileImageSchema("Avatar", 500_000);
const profileBackgroundSchema = profileImageSchema("Profile background", 850_000);

const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(40).optional(),
  bio: z.string().max(500).nullable().optional(),
  avatarUrl: avatarSchema,
  profileBackgroundUrl: profileBackgroundSchema,
  interests: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  isProfilePrivate: z.boolean().optional()
});

usersRouter.patch(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = updateProfileSchema.parse(req.body);
    for (const [field, value] of [["Avatar", input.avatarUrl], ["Profile background", input.profileBackgroundUrl]] as const) {
      if (!value?.startsWith("data:")) continue;
      const match = value.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/);
      if (!match) throw new HttpError(400, `${field} data URL is malformed`);
      const upload = await validateImageUpload(Buffer.from(match[2], "base64"), match[1]);
      if (upload.width > 1200 || upload.height > 1200 || upload.frameCount !== 1) {
        throw new HttpError(413, `${field} images must be static and no larger than 1200×1200 pixels.`);
      }
    }
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: input,
      select: userProfileSelect
    });

    res.json({ user });
  })
);

usersRouter.get(
  "/me/activity",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [ratings, reviews] = await Promise.all([
      prisma.rating.findMany({
        where: { userId: req.user!.id },
        orderBy: { updatedAt: "desc" },
        take: 10,
        include: {
          mediaItem: { select: activityMediaItemSelect }
        }
      }),
      prisma.review.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          mediaItem: { select: activityMediaItemSelect }
        }
      })
    ]);

    res.json({ ratings, reviews });
  })
);

usersRouter.get(
  "/me/export",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const account = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        profileBackgroundUrl: true,
        interests: true,
        isProfilePrivate: true,
        showActivity: true,
        termsAcceptedAt: true,
        termsVersion: true,
        privacyVersion: true,
        notifyReviewLikes: true,
        notifyThreadReplies: true,
        notifyNewArticles: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        ratings: true,
        reviews: true,
        reviewLikes: true,
        bookmarks: true,
        forumPosts: true,
        forumReplies: true,
        groupFollows: true,
        reports: true,
        lists: { include: { items: true } },
        notifications: true,
        submittedMedia: true,
        uploadAssets: { select: { folder: true, fileName: true, contentType: true, byteSize: true, width: true, height: true, frameCount: true, createdAt: true } }
      }
    });
    if (!account) throw new HttpError(404, "Account not found");
    res.setHeader("Content-Disposition", `attachment; filename="lesola-export-${account.id}.json"`);
    res.json({ exportedAt: new Date().toISOString(), account });
  })
);

usersRouter.delete(
  "/me",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const { password } = z.object({ password: z.string().min(1).max(128) }).parse(req.body);
    const account = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { passwordHash: true, uploadAssets: { select: { folder: true, fileName: true } } }
    });
    if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
      throw new HttpError(400, "Password is incorrect");
    }

    await prisma.$transaction(async (tx) => {
      await tx.notification.deleteMany({ where: { actorUserId: req.user!.id } });
      await tx.mediaItem.updateMany({ where: { submittedById: req.user!.id }, data: { submittedBy: "Deleted user" } });
      await tx.user.delete({ where: { id: req.user!.id } });
    });

    await Promise.all(account.uploadAssets.map(async (asset) => {
      if (path.basename(asset.fileName) !== asset.fileName || !["groups", "news"].includes(asset.folder)) return;
      const suffix = `/${asset.folder}/${asset.fileName}`;
      const [categories, news, posts, replies] = await Promise.all([
        prisma.forumCategory.count({ where: { avatarUrl: { endsWith: suffix } } }),
        prisma.newsPost.count({ where: { OR: [{ imageUrl: { endsWith: suffix } }, { body: { contains: suffix } }] } }),
        prisma.forumPost.count({ where: { body: { contains: suffix } } }),
        prisma.forumReply.count({ where: { body: { contains: suffix } } })
      ]);
      // Public content can outlive the uploader account. Keep its asset row and
      // file (with a null owner) until that content is removed or reassigned.
      if (categories + news + posts + replies > 0) return;
      await prisma.uploadAsset.deleteMany({ where: { folder: asset.folder, fileName: asset.fileName, ownerId: null } });
      await unlink(path.join(uploadsRoot, asset.folder, asset.fileName)).catch(() => undefined);
    }));
    res.status(204).send();
  })
);

usersRouter.get(
  "/me/submissions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const submissions = await prisma.mediaItem.findMany({
      where: { submittedById: req.user!.id },
      orderBy: { createdAt: "desc" }
    });

    res.json({ submissions });
  })
);

usersRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const account = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        profileBackgroundUrl: true,
        interests: true,
        isProfilePrivate: true,
        showActivity: true,
        createdAt: true,
        lists: {
          where: { isPublic: true },
          orderBy: { updatedAt: "desc" },
          select: { id: true, name: true, description: true, isPublic: true, _count: { select: { items: true } } }
        },
        ratings: {
          orderBy: { updatedAt: "desc" },
          take: 10,
          select: { id: true, score: true, updatedAt: true, mediaItem: { select: activityMediaItemSelect } }
        },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, body: true, createdAt: true, mediaItem: { select: activityMediaItemSelect } }
        },
        bookmarks: {
          where: { mediaItem: { pending: false } },
          orderBy: { updatedAt: "desc" },
          take: 6,
          select: {
            id: true,
            status: true,
            mediaItemId: true,
            updatedAt: true,
            mediaItem: { select: activityMediaItemSelect }
          }
        }
      }
    });
    if (!account) throw new HttpError(404, "User not found");

    if (account.isProfilePrivate) {
      res.json({
        profile: {
          id: account.id,
          displayName: account.displayName,
          avatarUrl: account.avatarUrl,
          isPrivate: true
        }
      });
      return;
    }

    const bookmarkGroups = account.showActivity
      ? await prisma.bookmark.groupBy({
          by: ["status"],
          where: { userId: account.id, mediaItem: { pending: false } },
          _count: { _all: true }
        })
      : [];
    const bookmarkCounts = {
      total: bookmarkGroups.reduce((sum, group) => sum + group._count._all, 0),
      completed: bookmarkGroups.find((group) => group.status === "COMPLETED")?._count._all ?? 0,
      inProgress: bookmarkGroups.find((group) => group.status === "IN_PROGRESS")?._count._all ?? 0,
      planning: bookmarkGroups.find((group) => group.status === "WANT_TO_START")?._count._all ?? 0
    };

    res.json({
      profile: {
        id: account.id,
        displayName: account.displayName,
        bio: account.bio,
        avatarUrl: account.avatarUrl,
        profileBackgroundUrl: account.profileBackgroundUrl,
        interests: account.interests,
        createdAt: account.createdAt,
        isPrivate: false,
        lists: account.lists,
        activity: account.showActivity ? { ratings: account.ratings, reviews: account.reviews } : null,
        bookmarks: account.showActivity ? account.bookmarks : null,
        bookmarkCounts: account.showActivity ? bookmarkCounts : null
      }
    });
  })
);
