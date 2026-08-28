import { Router } from "express";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { asyncHandler } from "../../utils/http.js";

export const seoRouter = Router();

type SitemapEntry = {
  path: string;
  lastModified?: Date;
};

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function sitemapUrl(baseUrl: string, entry: SitemapEntry) {
  const location = new URL(entry.path, `${baseUrl}/`).toString();
  const lastModified = entry.lastModified
    ? `<lastmod>${entry.lastModified.toISOString()}</lastmod>`
    : "";
  return `<url><loc>${escapeXml(location)}</loc>${lastModified}</url>`;
}

seoRouter.get(
  "/sitemap.xml",
  asyncHandler(async (_req, res) => {
    const [media, articles, collections, lists] = await Promise.all([
      prisma.mediaItem.findMany({
        where: { pending: false },
        select: { slug: true, updatedAt: true },
        orderBy: { id: "asc" }
      }),
      prisma.newsPost.findMany({
        where: { status: "published" },
        select: { slug: true, updatedAt: true },
        orderBy: { slug: "asc" }
      }),
      prisma.collection.findMany({
        where: { status: "published" },
        select: { slug: true, updatedAt: true },
        orderBy: { slug: "asc" }
      }),
      prisma.list.findMany({
        where: { isPublic: true },
        select: { id: true, updatedAt: true },
        orderBy: { id: "asc" }
      })
    ]);

    const entries: SitemapEntry[] = [
      { path: "/" },
      { path: "/books" },
      { path: "/acg" },
      { path: "/manga" },
      { path: "/manhwa" },
      { path: "/anime" },
      { path: "/games" },
      { path: "/music" },
      { path: "/movies" },
      { path: "/tv" },
      { path: "/discover" },
      { path: "/collections" },
      ...media.map((item) => ({ path: `/media/${encodeURIComponent(item.slug)}`, lastModified: item.updatedAt })),
      ...articles.map((article) => ({ path: `/articles/${encodeURIComponent(article.slug)}`, lastModified: article.updatedAt })),
      ...collections.map((collection) => ({ path: `/collections/${encodeURIComponent(collection.slug)}`, lastModified: collection.updatedAt })),
      ...lists.map((list) => ({ path: `/lists/${encodeURIComponent(list.id)}`, lastModified: list.updatedAt }))
    ];
    const baseUrl = new URL(env.APP_URL).origin;
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries.map((entry) => sitemapUrl(baseUrl, entry)),
      "</urlset>"
    ].join("");

    res
      .set("Cache-Control", "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400")
      .type("application/xml")
      .send(xml);
  })
);
