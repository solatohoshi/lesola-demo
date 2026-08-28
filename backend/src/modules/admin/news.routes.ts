import { Router } from "express";
import express from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { uploadLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";
import { acceptedImageContentTypes, validateImageUpload } from "../../utils/image-upload.js";
import { sanitizeRichContent } from "../../utils/rich-content.js";
import { storeImageUpload } from "../../utils/store-image-upload.js";
import { env } from "../../config/env.js";
import { optionalNullableHttpUrlSchema } from "../../utils/validation.js";
import { enqueueNewArticle } from "../../workers/outbox.js";

export const adminNewsRouter = Router();

adminNewsRouter.use(requireAuth, requireCapability("content:manage"));

const newsPostSchema = z.object({
  title: z.string().min(2).max(240),
  slug: z.string().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  summary: z.string().max(1000).nullable().optional(),
  body: z.string().max(100000).nullable().optional(),
  sourceName: z.string().max(120).nullable().optional(),
  sourceUrl: optionalNullableHttpUrlSchema,
  imageUrl: optionalNullableHttpUrlSchema,
  publishedAt: z.coerce.date().optional(),
  status: z.enum(["draft", "published"]).default("draft")
});

const newsPostUpdateSchema = newsPostSchema.partial();

adminNewsRouter.post(
  "/assets",
  uploadLimiter,
  express.raw({ type: acceptedImageContentTypes, limit: env.IMAGE_UPLOAD_MAX_BYTES }),
  asyncHandler(async (req, res) => {
    const upload = await validateImageUpload(req.body, req.headers["content-type"]);
    const stored = await storeImageUpload(req.user!.id, "news", upload);
    res.status(201).json({ url: stored.url });
  })
);

adminNewsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const posts = await prisma.newsPost.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100
    });

    res.json({ posts });
  })
);

adminNewsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = newsPostSchema.parse(req.body);
    const post = await prisma.$transaction(async (tx) => {
      const created = await tx.newsPost.create({
        data: { ...input, body: input.body ? sanitizeRichContent(input.body) : input.body }
      });
      if (created.status === "published") await enqueueNewArticle(tx, created);
      return created;
    });

    res.status(201).json({ post });
  })
);

adminNewsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = newsPostUpdateSchema.parse(req.body);
    const existing = await prisma.newsPost.findUnique({ where: { id: getRouteParam(req, "id") }, select: { status: true } });
    if (!existing) throw new HttpError(404, "News post not found");
    const post = await prisma.$transaction(async (tx) => {
      const updated = await tx.newsPost.update({
        where: { id: getRouteParam(req, "id") },
        data: { ...input, body: input.body === undefined ? undefined : input.body === null ? null : sanitizeRichContent(input.body) }
      });
      if (existing.status !== "published" && updated.status === "published") await enqueueNewArticle(tx, updated);
      return updated;
    });

    res.json({ post });
  })
);

adminNewsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { linkNewsPostId: id } }),
      prisma.outboxEvent.deleteMany({ where: { dedupeKey: `new-article:${id}` } }),
      prisma.newsPost.delete({ where: { id } })
    ]);
    res.status(204).send();
  })
);
