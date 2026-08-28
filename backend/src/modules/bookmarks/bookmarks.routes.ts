import { ProgressStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { interactionLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, HttpError } from "../../utils/http.js";

export const bookmarksRouter = Router();

const bookmarkSchema = z.object({
  mediaItemId: z.string().min(1),
  status: z.nativeEnum(ProgressStatus).default(ProgressStatus.WANT_TO_START)
});

bookmarksRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: req.user!.id },
      include: { mediaItem: true },
      orderBy: { updatedAt: "desc" }
    });

    res.json({ bookmarks });
  })
);

bookmarksRouter.put(
  "/",
  requireAuth,
  interactionLimiter,
  asyncHandler(async (req, res) => {
    const input = bookmarkSchema.parse(req.body);
    const mediaItem = await prisma.mediaItem.findFirst({
      where: { id: input.mediaItemId, pending: false },
      select: { id: true }
    });
    if (!mediaItem) throw new HttpError(404, "Media item not found");

    const bookmark = await prisma.bookmark.upsert({
      where: {
        userId_mediaItemId: {
          userId: req.user!.id,
          mediaItemId: input.mediaItemId
        }
      },
      update: { status: input.status },
      create: {
        userId: req.user!.id,
        mediaItemId: input.mediaItemId,
        status: input.status
      }
    });

    res.json({ bookmark });
  })
);

bookmarksRouter.delete(
  "/:mediaItemId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const mediaItemId = req.params["mediaItemId"] as string;
    await prisma.bookmark.deleteMany({
      where: { userId: req.user!.id, mediaItemId },
    });
    res.json({ ok: true });
  })
);
