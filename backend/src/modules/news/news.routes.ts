import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";

export const newsRouter = Router();

newsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const posts = await prisma.newsPost.findMany({
      where: { status: "published" },
      orderBy: { publishedAt: "desc" },
      take: 30
    });

    res.json({ posts });
  })
);

newsRouter.get(
  "/:identifier",
  asyncHandler(async (req, res) => {
    const identifier = getRouteParam(req, "identifier");
    const post = await prisma.newsPost.findFirst({
      where: {
        status: "published",
        OR: [{ id: identifier }, { slug: identifier }]
      }
    });
    if (!post) {
      throw new HttpError(404, "News post not found");
    }

    res.json({ post });
  })
);
