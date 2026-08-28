import { MediaType, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { optionalViewerUserId, requireAuth } from "../../middleware/auth.js";
import { extractionLimiter, submissionLimiter } from "../../middleware/rate-limits.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";
import { catalogSourceIdentity } from "../../utils/catalog-source.js";
import { httpUrlSchema } from "../../utils/validation.js";
import { extractCatalogLink } from "../admin/catalog-link-extractor.js";
import {
  catalogEditFields,
  catalogEditJson,
  catalogEditSchema,
  changedCatalogEdit,
  normalizeCatalogEdit
} from "../catalog/catalog-edit.js";
import {
  catalogDraftSchema,
  catalogMediaTypes,
  normalizeTags,
  normalizeWatchSources,
  supportsSeasons
} from "../catalog/catalog-draft.js";
import { findExistingMangaSeries } from "../catalog/manga-series.js";

export const mediaRouter = Router();

const browseMediaTypes = [...catalogMediaTypes, "ACG"] as const;
const acgMediaTypes = [MediaType.MANGA, MediaType.MANHWA, MediaType.ANIME, MediaType.GAME];

const toneGroups: Record<string, string[]> = {
  "warm-tender": ["romantic", "tender", "warm", "sweet", "gentle", "intimate", "soft", "heartwarming", "affectionate"],
  "funny-playful": ["funny", "fun", "comedic", "witty", "playful", "campy", "cheeky", "light"],
  "emotional-reflective": ["emotional", "reflective", "bittersweet", "melancholic", "melancholy", "aching", "poignant", "introspective", "heartfelt"],
  "dark-tense": ["dark", "tense", "eerie", "gritty", "intense", "suspenseful", "tragic", "heavy", "brutal", "unsettling", "haunting"],
  "hopeful-cozy": ["cozy", "hopeful", "joyful", "healing", "affirming", "wholesome", "feel-good"],
  "bold-political": ["political", "defiant", "fierce", "urgent", "rebellious", "provocative"],
  "adventurous-epic": ["adventurous", "epic", "action-packed", "thrilling", "heroic"],
  "sensual-passionate": ["sensual", "steamy", "erotic", "seductive", "passionate", "charged"],
  "dreamy-atmospheric": ["atmospheric", "lush", "dreamy", "dreamlike", "whimsical", "lyrical", "gothic", "moody", "surreal"]
};

const genreGroups: Record<string, string[]> = {
  romance: ["romance", "romantic-comedy", "romantic-drama", "teen-romance"],
  drama: ["drama", "tv-drama", "thai-drama", "asian-drama", "japanese-drama", "filipino-drama", "period-drama", "historical-drama", "comedy-drama", "dramedy", "melodrama"],
  comedy: ["comedy", "romantic-comedy", "humor", "sitcom", "dark-comedy", "standup"],
  fantasy: ["fantasy", "epic-fantasy", "dark-fantasy", "historical-fantasy", "magical-realism", "fairy-tale", "supernatural", "wuxia"],
  "science-fiction": ["science-fiction", "sci-fi", "space-opera", "dystopian", "apocalyptic", "cyberpunk", "mecha"],
  "mystery-crime": ["mystery", "crime", "thriller", "psychological-thriller", "noir", "spy", "heist", "procedural"],
  horror: ["horror", "body-horror", "cosmic-horror", "survival-horror", "slasher", "vampire", "vampires"],
  historical: ["historical", "period-piece", "period-drama", "historical-drama", "historical-fiction", "history", "biopic"],
  "coming-of-age": ["coming-of-age", "young-adult", "ya", "youth", "teen", "school", "college-life"],
  nonfiction: ["nonfiction", "documentary", "memoir", "biography", "biographical", "essays", "history", "criticism"],
  "action-adventure": ["action", "adventure", "action-comedy", "superhero", "war", "survival-game", "open-world"],
  "slice-of-life": ["slice-of-life", "life", "family", "workplace", "school", "sports"],
  pop: ["pop", "indie-pop", "synth-pop", "art-pop", "pop-rock", "bedroom-pop", "alt-pop", "hyperpop", "dance-pop", "power-pop"],
  rock: ["rock", "indie-rock", "folk-rock", "alt-rock", "pop-rock", "art-rock", "blues-rock", "grunge", "metal"],
  "indie-alternative": ["indie", "indie-pop", "indie-rock", "indie-folk", "alternative", "alt-pop", "alt-rock"],
  "folk-country": ["folk", "country", "americana", "singer-songwriter", "indie-folk", "folk-rock", "alt-country"],
  "r-and-b-soul": ["r-and-b", "alt-r-and-b", "soul", "neo-soul", "folk-soul"],
  "electronic-dance": ["electronic", "electropop", "electro", "house", "dance", "dance-pop", "synth-pop"],
  "hip-hop-rap": ["hip-hop", "rap", "latin-trap", "industrial-hip-hop"],
  "punk-metal": ["punk", "pop-punk", "dance-punk", "queercore", "riot-grrrl", "metal", "hardcore"],
  literature: ["literary-fiction", "literary", "fiction", "classic", "short-stories", "short-story", "novella", "modernist"],
  poetry: ["poetry", "spoken-word"],
  "memoir-essays": ["memoir", "graphic-memoir", "essays", "diary", "autobiography", "autobiographical-fiction"],
  documentary: ["documentary"],
  musical: ["musical", "music", "opera", "performing-arts"],
  animation: ["animation", "animated", "anime", "manga", "manhwa"],
  reality: ["reality", "reality-tv", "competition"],
  sports: ["sports", "sport", "baseball", "basketball", "softball", "roller-derby", "figure-skating"],
  "games-interactive": ["video-game", "video-games", "visual-novel", "interactive-fiction", "dating-sim", "rpg", "choice-driven", "puzzle"]
};

const genreGroupsByType: Partial<Record<(typeof browseMediaTypes)[number], string[]>> = {
  BOOK: ["romance", "literature", "poetry", "memoir-essays", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "nonfiction"],
  MUSIC: ["pop", "rock", "indie-alternative", "folk-country", "r-and-b-soul", "electronic-dance", "hip-hop-rap", "punk-metal"],
  MOVIE: ["romance", "drama", "comedy", "documentary", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "action-adventure", "musical", "animation", "sports"],
  TV: ["romance", "drama", "comedy", "documentary", "reality", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "action-adventure", "musical", "animation", "sports"],
  MANGA: ["romance", "drama", "comedy", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "action-adventure", "slice-of-life", "sports"],
  MANHWA: ["romance", "drama", "comedy", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "action-adventure", "slice-of-life", "sports"],
  ANIME: ["romance", "drama", "comedy", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "action-adventure", "slice-of-life", "sports", "animation"],
  GAME: ["romance", "drama", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "action-adventure", "games-interactive"],
  ACG: ["romance", "drama", "comedy", "fantasy", "science-fiction", "mystery-crime", "horror", "historical", "coming-of-age", "action-adventure", "slice-of-life", "sports", "animation", "games-interactive"]
};

const groupedTags = (groups: Record<string, string[]>, values: string[]) => Object.entries(groups)
  .filter(([, aliases]) => aliases.some((alias) => values.includes(alias)))
  .map(([value]) => value);

const listSchema = z.object({
  type: z.enum(browseMediaTypes).optional(),
  search: z.string().trim().min(1).optional(),
  tag: z.string().trim().min(1).optional(),
  representation: z.string().trim().min(1).optional(),
  tone: z.string().trim().min(1).optional(),
  country: z.string().trim().min(1).optional(),
  year: z.coerce.number().int().min(0).max(new Date().getFullYear() + 5).optional(),
  personName: z.string().trim().min(1).optional(),
  sort: z.enum(["recently_added", "rating", "recently_marked", "title"]).default("recently_added"),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(21).default(20)
});

mediaRouter.post(
  "/submissions/extract-link",
  requireAuth,
  extractionLimiter,
  asyncHandler(async (req, res) => {
    const { url } = z.object({ url: httpUrlSchema }).parse(req.body);
    res.json({ item: await extractCatalogLink(url) });
  })
);

mediaRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = listSchema.parse(req.query);
    const typeFilter: Prisma.MediaItemWhereInput["type"] = query.type === "ACG"
      ? { in: acgMediaTypes }
      : query.type as MediaType | undefined;

    const where: Prisma.MediaItemWhereInput = {
      pending: false,
      type: typeFilter,
      tags: query.tag ? { hasSome: genreGroups[query.tag] ?? [query.tag] } : undefined,
      representationTags: query.representation ? { has: query.representation } : undefined,
      toneTags: query.tone ? { hasSome: toneGroups[query.tone] ?? [query.tone] } : undefined,
      country: query.country ? { equals: query.country, mode: "insensitive" } : undefined,
      releaseYear: query.year,
      credits: query.personName ? { some: { person: { name: { contains: query.personName, mode: "insensitive" } } } } : undefined,
      OR: query.search
          ? [
            { title: { contains: query.search, mode: "insensitive" } },
            { originalTitle: { contains: query.search, mode: "insensitive" } },
            { creator: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
            { tags: { has: query.search.toLowerCase() } },
            { representationTags: { has: query.search.toLowerCase() } },
            { toneTags: { has: query.search.toLowerCase() } }
          ]
        : undefined
    };
    const facetTypes = query.type === "ACG" ? acgMediaTypes : query.type ? [query.type as MediaType] : [];
    const facetTypeSql = facetTypes.length
      ? Prisma.sql`AND "type"::text IN (${Prisma.join(facetTypes)})`
      : Prisma.empty;
    const [items, total, genreRows, toneRows, countryRows] = await Promise.all([
      findBrowseItems(where, query),
      prisma.mediaItem.count({ where }),
      prisma.$queryRaw<Array<{ value: string }>>(Prisma.sql`
        SELECT DISTINCT unnest("tags") AS value FROM "MediaItem"
        WHERE "pending" = false ${facetTypeSql} ORDER BY value
      `),
      prisma.$queryRaw<Array<{ value: string }>>(Prisma.sql`
        SELECT DISTINCT unnest("toneTags") AS value FROM "MediaItem"
        WHERE "pending" = false ${facetTypeSql} ORDER BY value
      `),
      prisma.$queryRaw<Array<{ value: string }>>(Prisma.sql`
        SELECT DISTINCT "country" AS value FROM "MediaItem"
        WHERE "pending" = false AND "country" IS NOT NULL AND btrim("country") <> '' ${facetTypeSql} ORDER BY value
      `)
    ]);

    const uniqueSorted = (values: Array<string | null>) => [...new Set(values.filter((value): value is string => Boolean(value?.trim())))]
      .sort((a, b) => a.localeCompare(b));

    res.json({
      items,
      filters: {
        genres: groupedTags(genreGroups, genreRows.map((row) => row.value))
          .filter((genre) => !query.type || genreGroupsByType[query.type]?.includes(genre)),
        tones: groupedTags(toneGroups, toneRows.map((row) => row.value)),
        countries: uniqueSorted(countryRows.map((row) => row.value))
      },
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit))
      }
    });
  })
);

const browseItemInclude = {
  ratings: { select: { score: true } },
  _count: { select: { ratings: true, reviews: true, bookmarks: true } }
} as const;

async function findBrowseItems(where: Prisma.MediaItemWhereInput, query: z.infer<typeof listSchema>) {
  const skip = (query.page - 1) * query.limit;
  const orderBy: Prisma.MediaItemOrderByWithRelationInput[] = query.sort === "title"
    ? [{ title: "asc" }, { createdAt: "desc" }]
    : query.sort === "rating"
      ? [{ ratingAverage: "desc" }, { ratingCount: "desc" }, { createdAt: "desc" }]
      : query.sort === "recently_marked"
        ? [{ lastMarkedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }]
        : [{ createdAt: "desc" }];
  return prisma.mediaItem.findMany({
    where,
    orderBy,
    skip,
    take: query.limit,
    include: browseItemInclude
  });
}

mediaRouter.post(
  "/submissions",
  requireAuth,
  submissionLimiter,
  asyncHandler(async (req, res) => {
    const input = catalogDraftSchema.parse(req.body);
    const submittedBy = req.user!.displayName || req.user!.email;

    const existingMangaSeries = await findExistingMangaSeries(input.type, input.title, input.creator);
    if (existingMangaSeries) {
      throw new HttpError(409, `This volume already belongs to the catalog entry “${existingMangaSeries.title}”`);
    }

    const existing = await prisma.mediaItem.findFirst({
      where: {
        type: input.type as MediaType,
        title: { equals: input.title, mode: "insensitive" }
      },
      select: { id: true }
    });

    if (existing) {
      throw new HttpError(409, "This media item is already in the catalog");
    }

    const item = await prisma.mediaItem.create({
      data: {
        type: input.type as MediaType,
        title: input.title,
        originalTitle: input.originalTitle?.trim() || null,
        creator: input.creator?.trim() || null,
        releaseYear: input.releaseYear ?? null,
        description: input.description?.trim() || null,
        externalUrl: input.externalUrl?.trim() || null,
        ...(catalogSourceIdentity(input.externalUrl) ?? {}),
        coverImageUrl: input.coverImageUrl?.trim() || null,
        runtimeMinutes: input.runtimeMinutes ?? null,
        completedSeasons: input.type === "TV" || input.type === "ANIME" ? input.completedSeasons ?? null : null,
        prominence: input.prominence ?? null,
        country: input.country?.trim() || null,
        whereToWatch: normalizeWatchSources(input.whereToWatch),
        tags: normalizeTags(input.tags),
        representationTags: normalizeTags(input.representationTags),
        toneTags: normalizeTags(input.toneTags),
        pending: true,
        submittedBy,
        submittedById: req.user!.id,
        tracks: input.tracks.length ? { create: input.tracks } : undefined,
        chapters: input.chapters.length ? { create: input.chapters } : undefined,
        mediaPhotos: input.mediaPhotos.length ? { create: input.mediaPhotos } : undefined,
        credits: input.credits.length ? { create: input.credits.map((credit) => ({
          role: credit.role, character: credit.character ?? null, billingOrder: credit.billingOrder,
          person: { connectOrCreate: { where: { name: credit.name }, create: { name: credit.name, photoUrl: credit.photoUrl ?? null } } }
        })) } : undefined,
        seasons: supportsSeasons(input.type) && input.seasons.length ? {
          create: input.seasons.map((season) => ({
            seasonNumber: season.seasonNumber,
            title: season.title ?? null,
            airYear: season.airYear ?? null,
            episodeCount: season.episodeCount ?? season.episodes.length,
            episodes: { create: season.episodes.map((episode) => ({
              episodeNumber: episode.episodeNumber,
              title: episode.title ?? null,
              synopsis: episode.synopsis ?? null,
              airDate: episode.airDate ?? null
            })) }
          }))
        } : undefined
      },
      include: { tracks: true, chapters: true, mediaPhotos: true, credits: { include: { person: true } }, seasons: { include: { episodes: true } } }
    });

    res.status(201).json({ item });
  })
);

mediaRouter.post(
  "/:id/edit-proposals",
  requireAuth,
  submissionLimiter,
  asyncHandler(async (req, res) => {
    const input = normalizeCatalogEdit(catalogEditSchema.parse(req.body));
    const id = getRouteParam(req, "id");
    const item = await prisma.mediaItem.findFirst({
      where: { id, pending: false },
      select: {
        id: true,
        type: true,
        title: true,
        originalTitle: true,
        creator: true,
        description: true,
        coverImageUrl: true,
        externalUrl: true,
        releaseYear: true,
        runtimeMinutes: true,
        completedSeasons: true,
        prominence: true,
        tags: true,
        country: true,
        representationTags: true,
        toneTags: true,
        whereToWatch: true
      }
    });
    if (!item) throw new HttpError(404, "Media item not found");
    if (item.type !== MediaType.MOVIE && input.runtimeMinutes != null) {
      throw new HttpError(400, "Only movie items can have a runtime");
    }
    if (!supportsSeasons(item.type) && input.completedSeasons != null) {
      throw new HttpError(400, "Only TV and Anime items can have completed seasons");
    }

    const proposedData = changedCatalogEdit(item, input);
    if (!catalogEditFields.some((field) => proposedData[field] !== undefined)) {
      throw new HttpError(400, "Change at least one field before submitting");
    }

    const pendingProposal = await prisma.mediaEditProposal.findFirst({
      where: { mediaItemId: id, submitterId: req.user!.id, status: "PENDING" },
      select: { id: true }
    });
    const proposal = pendingProposal
      ? await prisma.mediaEditProposal.update({
          where: { id: pendingProposal.id },
          data: { proposedData: catalogEditJson(proposedData) }
        })
      : await prisma.mediaEditProposal.create({
          data: {
            mediaItemId: id,
            submitterId: req.user!.id,
            proposedData: catalogEditJson(proposedData)
          }
        });

    res.status(pendingProposal ? 200 : 201).json({ proposal });
  })
);


const recommendationsQuerySchema = z.object({
  type: z.enum(browseMediaTypes).optional(),
  limit: z.coerce.number().int().positive().max(24).default(12),
});

mediaRouter.get(
  "/recommendations",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = recommendationsQuerySchema.parse(req.query);
    const typeFilter: Prisma.MediaItemWhereInput["type"] = query.type === "ACG"
      ? { in: acgMediaTypes }
      : query.type as MediaType | undefined;

    const [signalBookmarks, highRatings] = await Promise.all([
      prisma.bookmark.findMany({
        where: {
          userId: req.user!.id,
          status: { in: ["IN_PROGRESS", "COMPLETED"] },
          mediaItem: query.type ? { type: typeFilter } : undefined,
        },
        include: { mediaItem: true },
      }),
      prisma.rating.findMany({
        where: {
          userId: req.user!.id,
          score: { gte: 4 },
          mediaItem: query.type ? { type: typeFilter } : undefined,
        },
        include: { mediaItem: true },
      }),
    ]);

    const seedItems = [...signalBookmarks.map((b) => b.mediaItem), ...highRatings.map((r) => r.mediaItem)];
    if (seedItems.length === 0) {
      res.json({ items: [] });
      return;
    }

    const excludeIds = new Set(seedItems.map((i) => i.id));
    const tagSet = new Set<string>();
    const repSet = new Set<string>();
    const toneSet = new Set<string>();
    const countrySet = new Set<string>();
    for (const item of seedItems) {
      item.tags.forEach((t) => tagSet.add(t));
      item.representationTags.forEach((t) => repSet.add(t));
      item.toneTags.forEach((t) => toneSet.add(t));
      if (item.country) countrySet.add(item.country);
    }

    const similarityFilters: Prisma.MediaItemWhereInput[] = [
      tagSet.size ? { tags: { hasSome: [...tagSet] } } : null,
      repSet.size ? { representationTags: { hasSome: [...repSet] } } : null,
      toneSet.size ? { toneTags: { hasSome: [...toneSet] } } : null,
    ].filter(Boolean) as Prisma.MediaItemWhereInput[];

    const candidates = await prisma.mediaItem.findMany({
      where: {
        pending: false,
        id: { notIn: [...excludeIds] },
        type: query.type ? typeFilter : seedItems[0]?.type,
        OR: similarityFilters.length ? similarityFilters : undefined,
      },
      take: 200,
      include: {
        _count: { select: { ratings: true, reviews: true, bookmarks: true } },
      },
    });

    const items = candidates
      .map((candidate) => {
        let score = 0;
        score += candidate.tags.filter((t) => tagSet.has(t)).length;
        score += candidate.representationTags.filter((t) => repSet.has(t)).length * 2;
        score += candidate.toneTags.filter((t) => toneSet.has(t)).length;
        if (candidate.country && countrySet.has(candidate.country)) score += 1;
        return { candidate, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, query.limit)
      .map((s) => s.candidate);

    res.json({ items });
  })
);

mediaRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const identifier = getRouteParam(req, "id");
    const viewerUserId = await optionalViewerUserId(req);

    const item = await prisma.mediaItem.findFirst({
      where: {
        pending: false,
        OR: [{ id: identifier }, { slug: identifier }]
      },
      include: {
        ratings: { select: { score: true } },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: {
            user: { select: { id: true, displayName: true, avatarUrl: true } },
            _count: { select: { likes: true } },
            likes: { where: { userId: viewerUserId ?? "" }, select: { id: true } }
          }
        },
        credits: {
          orderBy: { billingOrder: "asc" },
          include: { person: { select: { id: true, name: true, photoUrl: true, country: true, birthYear: true } } }
        },
        tracks: { orderBy: { position: "asc" } },
        chapters: { orderBy: { position: "asc" } },
        seasons: {
          orderBy: { seasonNumber: "asc" },
          include: { episodes: { orderBy: { episodeNumber: "asc" } } }
        },
        mediaPhotos: { orderBy: { sortOrder: "asc" } }
      }
    });

    if (!item) {
      throw new HttpError(404, "Media item not found");
    }

    const id = item.id;
    const [viewerRating, viewerReview, includedInLists] = await Promise.all([
      viewerUserId
        ? prisma.rating.findUnique({
            where: {
              userId_mediaItemId: {
                userId: viewerUserId,
                mediaItemId: id
              }
            },
            select: { score: true }
          })
        : null,
      viewerUserId
        ? prisma.review.findFirst({
            where: {
              userId: viewerUserId,
              mediaItemId: id
            },
            orderBy: { createdAt: "desc" },
            include: {
              user: { select: { id: true, displayName: true, avatarUrl: true } },
              _count: { select: { likes: true } },
              likes: { where: { userId: viewerUserId }, select: { id: true } }
            }
          })
        : null,
      prisma.list.findMany({
        where: {
          isPublic: true,
          items: { some: { mediaItemId: id } }
        },
        orderBy: { updatedAt: "desc" },
        take: 12,
        select: {
          id: true,
          name: true,
          description: true,
          isPublic: true,
          user: { select: { id: true, displayName: true, avatarUrl: true } },
          items: {
            where: { mediaItem: { pending: false } },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { mediaItem: true }
          },
          _count: { select: { items: true } }
        }
      })
    ]);

    const similarityFilters: Prisma.MediaItemWhereInput[] = [
      item.tags.length ? { tags: { hasSome: item.tags } } : null,
      item.representationTags.length ? { representationTags: { hasSome: item.representationTags } } : null,
      item.toneTags.length ? { toneTags: { hasSome: item.toneTags } } : null
    ].filter(Boolean) as Prisma.MediaItemWhereInput[];
    const recommendations = await prisma.mediaItem.findMany({
      where: {
        pending: false,
        id: { not: id },
        type: item.type,
        OR: similarityFilters.length ? similarityFilters : undefined
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
      include: {
        _count: { select: { ratings: true, reviews: true, bookmarks: true } }
      }
    });
    if (recommendations.length < 10) {
      const fallbackRecommendations = await prisma.mediaItem.findMany({
        where: {
          pending: false,
          id: { notIn: [id, ...recommendations.map((recommendation) => recommendation.id)] },
          type: item.type
        },
        orderBy: { updatedAt: "desc" },
        take: 10 - recommendations.length,
        include: {
          _count: { select: { ratings: true, reviews: true, bookmarks: true } }
        }
      });
      recommendations.push(...fallbackRecommendations);
    }

    const withLikeState = (review: typeof item.reviews[number] | typeof viewerReview) => {
      if (!review) return null;
      const { _count, likes, ...rest } = review;
      return { ...rest, likeCount: _count.likes, viewerLiked: likes.length > 0 };
    };
    res.json({
      item: {
        ...item,
        reviews: item.reviews.map((review) => withLikeState(review)),
        viewerRating,
        viewerReview: withLikeState(viewerReview),
        includedInLists
      },
      recommendations
    });
  })
);
