import { MediaType, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { extractionLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";
import { catalogSourceIdentity } from "../../utils/catalog-source.js";
import { httpUrlSchema } from "../../utils/validation.js";
import {
  catalogDraftSchema,
  catalogDraftUpdateSchema,
  normalizeTags,
  normalizeWatchSources,
  supportsSeasons
} from "../catalog/catalog-draft.js";
import { catalogEditSchema, normalizeCatalogEdit } from "../catalog/catalog-edit.js";
import { findExistingMangaSeries } from "../catalog/manga-series.js";
import { extractCatalogLink } from "./catalog-link-extractor.js";
import { syncSeasons } from "./sync-seasons.js";

export const adminCatalogRouter = Router();

adminCatalogRouter.use(requireAuth, requireCapability("catalog:manage"));

adminCatalogRouter.post(
  "/extract-link",
  extractionLimiter,
  asyncHandler(async (req, res) => {
    const { url } = z.object({ url: httpUrlSchema }).parse(req.body);
    res.json({ item: await extractCatalogLink(url) });
  })
);

adminCatalogRouter.get(
  "/items",
  asyncHandler(async (req, res) => {
    const { search, type, page: rawPage, limit: rawLimit } = req.query as Record<string, string>;
    const page = Math.max(1, parseInt(rawPage ?? "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(rawLimit ?? "20", 10) || 20));
    const validTypes = ["BOOK", "MANGA", "MANHWA", "ANIME", "GAME", "MUSIC", "MOVIE", "TV"];
    const acgMediaTypes = [MediaType.MANGA, MediaType.MANHWA, MediaType.ANIME, MediaType.GAME];
    const typeFilter: Prisma.MediaItemWhereInput["type"] = type === "ACG"
      ? { in: acgMediaTypes }
      : type && validTypes.includes(type) ? (type as MediaType) : undefined;
    const where: Prisma.MediaItemWhereInput = {
      pending: false,
      type: typeFilter,
      ...(search?.trim()
        ? {
            OR: [
              { title: { contains: search.trim(), mode: "insensitive" } },
              { originalTitle: { contains: search.trim(), mode: "insensitive" } },
              { creator: { contains: search.trim(), mode: "insensitive" } }
            ]
          }
        : {})
    };
    const [items, total] = await Promise.all([
      prisma.mediaItem.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: { _count: { select: { ratings: true, reviews: true, bookmarks: true } } }
      }),
      prisma.mediaItem.count({ where })
    ]);
    res.json({ items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  })
);

adminCatalogRouter.get(
  "/items/:id",
  asyncHandler(async (req, res) => {
    const item = await prisma.mediaItem.findUnique({
      where: { id: getRouteParam(req, "id") },
      include: catalogDetailInclude
    });
    if (!item) throw new HttpError(404, "Media item not found");
    res.json({ item });
  })
);

adminCatalogRouter.get(
  "/submissions",
  asyncHandler(async (_req, res) => {
    const items = await prisma.mediaItem.findMany({
      where: { pending: true },
      orderBy: { createdAt: "desc" },
      take: 100
    });
    res.json({ items });
  })
);

adminCatalogRouter.get(
  "/edit-proposals",
  asyncHandler(async (_req, res) => {
    const proposals = await prisma.mediaEditProposal.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: {
        mediaItem: { select: { id: true, title: true, type: true, coverImageUrl: true } },
        submitter: { select: { id: true, displayName: true } }
      }
    });
    res.json({ proposals });
  })
);

adminCatalogRouter.patch(
  "/edit-proposals/:id",
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(["APPROVED", "REJECTED"]) }).parse(req.body);
    const proposal = await prisma.mediaEditProposal.findUnique({
      where: { id: getRouteParam(req, "id") },
      include: { mediaItem: { select: { id: true, type: true, title: true, creator: true } } }
    });
    if (!proposal) throw new HttpError(404, "Edit proposal not found");
    if (proposal.status !== "PENDING") throw new HttpError(409, "This edit proposal has already been reviewed");

    if (status === "REJECTED") {
      const rejected = await prisma.mediaEditProposal.update({
        where: { id: proposal.id },
        data: { status, reviewedAt: new Date(), reviewedById: req.user!.id }
      });
      res.json({ proposal: rejected });
      return;
    }

    const input = normalizeCatalogEdit(catalogEditSchema.parse(proposal.proposedData));
    if (proposal.mediaItem.type !== MediaType.MOVIE && input.runtimeMinutes != null) {
      throw new HttpError(400, "Only movie items can have a runtime");
    }
    if (!supportsSeasons(proposal.mediaItem.type) && input.completedSeasons != null) {
      throw new HttpError(400, "Only TV and Anime items can have completed seasons");
    }
    if (input.title || input.creator !== undefined) {
      const existingMangaSeries = await findExistingMangaSeries(
        proposal.mediaItem.type,
        input.title ?? proposal.mediaItem.title,
        input.creator === undefined ? proposal.mediaItem.creator : input.creator,
        proposal.mediaItem.id
      );
      if (existingMangaSeries) throw new HttpError(409, `This volume already belongs to “${existingMangaSeries.title}”`);
    }

    const approved = await prisma.$transaction(async (tx) => {
      await tx.mediaItem.update({
        where: { id: proposal.mediaItem.id },
        data: {
          title: input.title,
          originalTitle: input.originalTitle,
          creator: input.creator,
          description: input.description,
          coverImageUrl: input.coverImageUrl,
          externalUrl: input.externalUrl,
          ...(Object.prototype.hasOwnProperty.call(input, "externalUrl")
            ? (catalogSourceIdentity(input.externalUrl) ?? { sourceProvider: null, sourceId: null })
            : {}),
          releaseYear: input.releaseYear,
          runtimeMinutes: input.runtimeMinutes,
          completedSeasons: input.completedSeasons,
          prominence: input.prominence,
          tags: input.tags,
          country: input.country,
          representationTags: input.representationTags,
          toneTags: input.toneTags,
          whereToWatch: input.whereToWatch
        }
      });
      return tx.mediaEditProposal.update({
        where: { id: proposal.id },
        data: { status, reviewedAt: new Date(), reviewedById: req.user!.id }
      });
    });

    res.json({ proposal: approved });
  })
);

adminCatalogRouter.post(
  "/items/:id/approve",
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const existing = await prisma.mediaItem.findUnique({ where: { id }, select: { id: true, pending: true } });
    if (!existing) throw new HttpError(404, "Media item not found");
    const item = await prisma.mediaItem.update({ where: { id }, data: { pending: false } });
    res.json({ item });
  })
);

adminCatalogRouter.post(
  "/items",
  asyncHandler(async (req, res) => {
    const input = catalogDraftSchema.parse(req.body);
    if (!supportsSeasons(input.type) && input.seasons?.length) throw new HttpError(400, "Only TV and Anime items can have seasons and episodes");
    const existingMangaSeries = await findExistingMangaSeries(input.type, input.title, input.creator);
    if (existingMangaSeries) throw new HttpError(409, `This volume already belongs to “${existingMangaSeries.title}”; update that manga entry instead`);
    const item = await prisma.mediaItem.create({
      data: {
        type: input.type as MediaType,
        title: input.title,
        originalTitle: input.originalTitle,
        creator: input.creator,
        description: input.description,
        coverImageUrl: input.coverImageUrl,
        externalUrl: input.externalUrl,
        ...(catalogSourceIdentity(input.externalUrl) ?? {}),
        releaseYear: input.releaseYear,
        runtimeMinutes: input.runtimeMinutes,
        completedSeasons: supportsSeasons(input.type) ? input.completedSeasons : null,
        prominence: input.prominence,
        tags: normalizeTags(input.tags),
        country: input.country ?? null,
        representationTags: input.representationTags ? normalizeTags(input.representationTags) : [],
        toneTags: input.toneTags ? normalizeTags(input.toneTags) : [],
        whereToWatch: input.whereToWatch ? normalizeWatchSources(input.whereToWatch) : [],
        tracks: input.tracks?.length ? { create: input.tracks } : undefined,
        chapters: input.chapters?.length ? { create: input.chapters } : undefined,
        mediaPhotos: input.mediaPhotos?.length ? { create: input.mediaPhotos } : undefined,
        credits: input.credits?.length ? { create: input.credits.map((credit) => ({
          role: credit.role, character: credit.character ?? null, billingOrder: credit.billingOrder,
          person: { connectOrCreate: { where: { name: credit.name }, create: { name: credit.name, photoUrl: credit.photoUrl ?? null } } }
        })) } : undefined,
        seasons: supportsSeasons(input.type) && input.seasons?.length ? {
          create: input.seasons.map((season) => ({
            seasonNumber: season.seasonNumber,
            title: season.title ?? null,
            airYear: season.airYear ?? null,
            episodeCount: season.episodeCount ?? season.episodes.length,
            episodes: {
              create: season.episodes.map((episode) => ({
                episodeNumber: episode.episodeNumber,
                title: episode.title ?? null,
                synopsis: episode.synopsis ?? null,
                airDate: episode.airDate ?? null
              }))
            }
          }))
        } : undefined
      },
      include: catalogDetailInclude
    });

    res.status(201).json({ item });
  })
);

adminCatalogRouter.patch(
  "/items/:id",
  asyncHandler(async (req, res) => {
    const input = catalogDraftUpdateSchema.parse(req.body);
    const id = getRouteParam(req, "id");
    const existing = await prisma.mediaItem.findUnique({ where: { id }, select: { type: true } });
    if (!existing) throw new HttpError(404, "Media item not found");
    const resultingType = (input.type as MediaType | undefined) ?? existing.type;
    if (!supportsSeasons(resultingType) && input.seasons?.length) throw new HttpError(400, "Only TV and Anime items can have seasons and episodes");
    if (input.title || input.type || input.creator !== undefined) {
      const current = await prisma.mediaItem.findUniqueOrThrow({ where: { id }, select: { title: true, creator: true } });
      const existingMangaSeries = await findExistingMangaSeries(resultingType, input.title ?? current.title, input.creator === undefined ? current.creator : input.creator, id);
      if (existingMangaSeries) throw new HttpError(409, `This volume already belongs to “${existingMangaSeries.title}”; update that manga entry instead`);
    }

    const item = await prisma.$transaction(async (tx) => {
      await tx.mediaItem.update({
        where: { id },
        data: {
          type: input.type as MediaType | undefined,
          title: input.title,
          originalTitle: input.originalTitle,
          creator: input.creator,
          description: input.description,
          coverImageUrl: input.coverImageUrl,
          externalUrl: input.externalUrl,
          ...(input.externalUrl !== undefined
            ? (catalogSourceIdentity(input.externalUrl) ?? { sourceProvider: null, sourceId: null })
            : {}),
          releaseYear: input.releaseYear,
          runtimeMinutes: input.runtimeMinutes,
          completedSeasons: supportsSeasons(resultingType) ? input.completedSeasons : null,
          prominence: input.prominence,
          tags: input.tags ? normalizeTags(input.tags) : undefined,
          country: input.country,
          representationTags: input.representationTags ? normalizeTags(input.representationTags) : undefined,
          toneTags: input.toneTags ? normalizeTags(input.toneTags) : undefined,
          whereToWatch: input.whereToWatch ? normalizeWatchSources(input.whereToWatch) : undefined
        }
      });

      if (input.tracks !== undefined) {
        await tx.musicTrack.deleteMany({ where: { mediaItemId: id } });
        if (input.tracks.length) await tx.musicTrack.createMany({ data: input.tracks.map((track) => ({ mediaItemId: id, ...track })) });
      }
      if (input.chapters !== undefined) {
        await tx.bookChapter.deleteMany({ where: { mediaItemId: id } });
        if (input.chapters.length) await tx.bookChapter.createMany({ data: input.chapters.map((chapter) => ({ mediaItemId: id, ...chapter })) });
      }
      if (input.mediaPhotos !== undefined) {
        await tx.mediaPhoto.deleteMany({ where: { mediaItemId: id } });
        if (input.mediaPhotos.length) await tx.mediaPhoto.createMany({ data: input.mediaPhotos.map((photo) => ({ mediaItemId: id, ...photo })) });
      }
      if (input.credits !== undefined) {
        await tx.mediaCredit.deleteMany({ where: { mediaItemId: id } });
        for (const credit of input.credits) {
          const person = await tx.person.upsert({ where: { name: credit.name }, update: credit.photoUrl ? { photoUrl: credit.photoUrl } : {}, create: { name: credit.name, photoUrl: credit.photoUrl ?? null } });
          await tx.mediaCredit.create({ data: { mediaItemId: id, personId: person.id, role: credit.role, character: credit.character ?? null, billingOrder: credit.billingOrder } });
        }
      }

      if (input.seasons !== undefined || !supportsSeasons(resultingType)) {
        await syncSeasons(tx, id, supportsSeasons(resultingType) ? (input.seasons ?? []) : []);
      }

      return tx.mediaItem.findUniqueOrThrow({
        where: { id },
        include: catalogDetailInclude
      });
    });

    res.json({ item });
  })
);

const catalogDetailInclude = {
  tracks: { orderBy: { position: "asc" as const } },
  chapters: { orderBy: { position: "asc" as const } },
  credits: { orderBy: { billingOrder: "asc" as const }, include: { person: true } },
  mediaPhotos: { orderBy: { sortOrder: "asc" as const } },
  seasons: { orderBy: { seasonNumber: "asc" as const }, include: { episodes: { orderBy: { episodeNumber: "asc" as const } } } }
};

adminCatalogRouter.delete(
  "/items/:id",
  asyncHandler(async (req, res) => {
    const id = getRouteParam(req, "id");
    const existing = await prisma.mediaItem.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new HttpError(404, "Media item not found");
    await prisma.mediaItem.delete({ where: { id } });
    res.status(204).end();
  })
);
