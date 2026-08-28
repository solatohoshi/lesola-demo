import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { optionalViewerUserId, requireAuth } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";

export const listsRouter = Router();

const createListSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).nullable().optional(),
  isPublic: z.boolean().default(true),
});

const updateListSchema = createListSchema.partial();

const addItemSchema = z.object({
  mediaItemId: z.string().min(1),
  note: z.string().trim().max(500).nullable().optional(),
});

const listDetailInclude = {
  user: { select: { id: true, displayName: true, avatarUrl: true } },
  _count: { select: { items: { where: { mediaItem: { pending: false } } } } },
  items: {
    where: { mediaItem: { pending: false } },
    orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
    include: { mediaItem: true },
  },
} satisfies Prisma.ListInclude;

listsRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const lists = await prisma.list.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { items: true } } },
    });

    res.json({ lists });
  })
);

listsRouter.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = createListSchema.parse(req.body);
    const list = await prisma.list.create({
      data: {
        userId: req.user!.id,
        name: input.name,
        description: input.description ?? null,
        isPublic: input.isPublic,
      },
    });

    res.status(201).json({ list });
  })
);

listsRouter.get(
  "/user/:userId/:name",
  asyncHandler(async (req, res) => {
    const userId = getRouteParam(req, "userId");
    const name = getRouteParam(req, "name");
    const list = await prisma.list.findUnique({
      where: { userId_name: { userId, name } },
      include: listDetailInclude,
    });

    if (!list?.isPublic) {
      throw new HttpError(404, "List not found");
    }

    res.json({ list });
  })
);

listsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const viewerUserId = await optionalViewerUserId(req);

    const list = await prisma.list.findUnique({
      where: { id },
      include: listDetailInclude,
    });

    if (!list || (!list.isPublic && list.userId !== viewerUserId)) {
      throw new HttpError(404, "List not found");
    }

    res.json({ list });
  })
);

listsRouter.patch(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const input = updateListSchema.parse(req.body);

    const existing = await prisma.list.findUnique({ where: { id } });
    if (!existing) {
      throw new HttpError(404, "List not found");
    }
    if (existing.userId !== req.user!.id) {
      throw new HttpError(403, "You do not own this list");
    }

    const list = await prisma.list.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        isPublic: input.isPublic,
      },
    });

    res.json({ list });
  })
);

listsRouter.delete(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    await prisma.list.deleteMany({
      where: { id, userId: req.user!.id },
    });

    res.json({ ok: true });
  })
);

listsRouter.post(
  "/:id/items",
  requireAuth,
  asyncHandler(async (req, res) => {
    const listId = getRouteParam(req, "id");
    const input = addItemSchema.parse(req.body);

    const list = await prisma.list.findUnique({ where: { id: listId } });
    if (!list) {
      throw new HttpError(404, "List not found");
    }
    if (list.userId !== req.user!.id) {
      throw new HttpError(403, "You do not own this list");
    }
    const mediaItem = await prisma.mediaItem.findFirst({
      where: { id: input.mediaItemId, pending: false },
      select: { id: true },
    });
    if (!mediaItem) {
      throw new HttpError(404, "Media item not found");
    }

    const listItem = await prisma.listItem.upsert({
      where: {
        listId_mediaItemId: {
          listId,
          mediaItemId: input.mediaItemId,
        },
      },
      update: { note: input.note ?? null },
      create: {
        listId,
        mediaItemId: input.mediaItemId,
        note: input.note ?? null,
      },
    });

    res.status(201).json({ listItem });
  })
);

listsRouter.delete(
  "/:id/items/:mediaItemId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const listId = getRouteParam(req, "id");
    const mediaItemId = getRouteParam(req, "mediaItemId");

    const list = await prisma.list.findUnique({ where: { id: listId } });
    if (!list) {
      throw new HttpError(404, "List not found");
    }
    if (list.userId !== req.user!.id) {
      throw new HttpError(403, "You do not own this list");
    }

    await prisma.listItem.deleteMany({
      where: { listId, mediaItemId },
    });

    res.json({ ok: true });
  })
);
