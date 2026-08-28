import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam } from "../../utils/http.js";

export const adminEditorialRouter = Router();

adminEditorialRouter.use(requireAuth, requireCapability("content:manage"));

const collectionSchema = z.object({
  title: z.string().min(2).max(120),
  slug: z.string().min(2).max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  description: z.string().max(1000).nullable().optional(),
  status: z.enum(["draft", "published"]).default("draft"),
  sortOrder: z.number().int().default(0)
});

const collectionUpdateSchema = collectionSchema.partial();

const collectionItemSchema = z.object({
  mediaItemId: z.string().min(1),
  note: z.string().max(2000).nullable().optional(),
  sortOrder: z.number().int().default(0)
});

function slugifyCollectionTitle(title: string) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "collection";
}

async function uniqueCollectionSlug(title: string) {
  const base = slugifyCollectionTitle(title);
  let candidate = base;
  let suffix = 2;
  while (await prisma.collection.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

adminEditorialRouter.get(
  "/collections",
  asyncHandler(async (_req, res) => {
    const collections = await prisma.collection.findMany({
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: { mediaItem: true }
        }
      }
    });

    res.json({ collections });
  })
);

adminEditorialRouter.post(
  "/collections",
  asyncHandler(async (req, res) => {
    const input = collectionSchema.parse(req.body);
    const collection = await prisma.collection.create({
      data: {
        ...input,
        slug: input.slug ?? await uniqueCollectionSlug(input.title)
      },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: { mediaItem: true }
        }
      }
    });
    res.status(201).json({ collection });
  })
);

adminEditorialRouter.patch(
  "/collections/:id",
  asyncHandler(async (req, res) => {
    const input = collectionUpdateSchema.parse(req.body);
    const collection = await prisma.collection.update({
      where: { id: getRouteParam(req, "id") },
      data: input,
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: { mediaItem: true }
        }
      }
    });

    res.json({ collection });
  })
);

adminEditorialRouter.delete(
  "/collections/:id",
  asyncHandler(async (req, res) => {
    await prisma.collection.delete({ where: { id: getRouteParam(req, "id") } });
    res.status(204).send();
  })
);

adminEditorialRouter.post(
  "/collections/:id/items",
  asyncHandler(async (req, res) => {
    const input = collectionItemSchema.parse(req.body);
    const collectionItem = await prisma.collectionItem.upsert({
      where: {
        collectionId_mediaItemId: {
          collectionId: getRouteParam(req, "id"),
          mediaItemId: input.mediaItemId
        }
      },
      update: {
        note: input.note,
        sortOrder: input.sortOrder
      },
      create: {
        collectionId: getRouteParam(req, "id"),
        mediaItemId: input.mediaItemId,
        note: input.note,
        sortOrder: input.sortOrder
      }
    });

    res.status(201).json({ collectionItem });
  })
);

adminEditorialRouter.delete(
  "/collections/:id/items/:itemId",
  asyncHandler(async (req, res) => {
    await prisma.collectionItem.delete({
      where: {
        collectionId_mediaItemId: {
          collectionId: getRouteParam(req, "id"),
          mediaItemId: getRouteParam(req, "itemId")
        }
      }
    });

    res.status(204).send();
  })
);
