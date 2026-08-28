import { MediaType } from "@prisma/client";
import { z } from "zod";
import { httpUrlSchema, optionalNullableHttpUrlSchema } from "../../utils/validation.js";

export const catalogMediaTypes = ["BOOK", "MANGA", "MANHWA", "ANIME", "GAME", "MUSIC", "MOVIE", "TV"] as const;
export const catalogMediaTypeSchema = z.enum(catalogMediaTypes);

export const catalogTrackSchema = z.object({
  position: z.number().int().positive(),
  title: z.string().trim().min(1).max(500),
  durationMs: z.number().int().min(0).nullable().optional()
});

export const catalogChapterSchema = z.object({
  position: z.number().int().positive(),
  title: z.string().trim().min(1).max(500)
});

export const catalogCreditSchema = z.object({
  name: z.string().trim().min(1).max(240),
  role: z.string().trim().min(1).max(100),
  character: z.string().trim().max(500).nullable().optional(),
  billingOrder: z.number().int().min(0).default(0),
  photoUrl: optionalNullableHttpUrlSchema
});

export const catalogPhotoSchema = z.object({
  url: httpUrlSchema,
  caption: z.string().trim().max(500).nullable().optional(),
  photoType: z.enum(["backdrop", "poster", "still"]).default("backdrop"),
  sortOrder: z.number().int().min(0).default(0)
});

export const catalogEpisodeSchema = z.object({
  episodeNumber: z.number().int().positive(),
  title: z.string().trim().max(500).nullable().optional(),
  synopsis: z.string().trim().max(4000).nullable().optional(),
  airDate: z.string().trim().max(50).nullable().optional()
});

export const catalogSeasonSchema = z.object({
  seasonNumber: z.number().int().positive(),
  title: z.string().trim().max(240).nullable().optional(),
  airYear: z.number().int().min(1800).max(2200).nullable().optional(),
  episodeCount: z.number().int().min(0).nullable().optional(),
  episodes: z.array(catalogEpisodeSchema).max(2000).default([])
});

const uniqueNestedNumbers = (seasons: z.infer<typeof catalogSeasonSchema>[], ctx: z.RefinementCtx) => {
  const seasonNumbers = new Set<number>();
  seasons.forEach((season, seasonIndex) => {
    if (seasonNumbers.has(season.seasonNumber)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [seasonIndex, "seasonNumber"], message: "Season numbers must be unique" });
    }
    seasonNumbers.add(season.seasonNumber);
    const episodeNumbers = new Set<number>();
    season.episodes.forEach((episode, episodeIndex) => {
      if (episodeNumbers.has(episode.episodeNumber)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [seasonIndex, "episodes", episodeIndex, "episodeNumber"], message: "Episode numbers must be unique within a season" });
      }
      episodeNumbers.add(episode.episodeNumber);
    });
  });
};

export const catalogDraftSchema = z.object({
  type: catalogMediaTypeSchema.default("BOOK"),
  title: z.string().trim().min(1).max(240),
  originalTitle: z.string().trim().max(240).nullable().optional(),
  creator: z.string().trim().max(240).nullable().optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  coverImageUrl: optionalNullableHttpUrlSchema,
  externalUrl: optionalNullableHttpUrlSchema,
  releaseYear: z.number().int().min(0).max(new Date().getFullYear() + 5).nullable().optional(),
  runtimeMinutes: z.number().int().min(0).nullable().optional(),
  completedSeasons: z.number().int().min(0).nullable().optional(),
  prominence: z.enum(["Protagonist", "Main", "Ensemble", "Several", "Supporting", "Occasional", "Minor"]).nullable().optional(),
  tags: z.array(z.string()).max(100).default([]),
  country: z.string().trim().max(100).nullable().optional(),
  representationTags: z.array(z.string()).max(100).default([]),
  toneTags: z.array(z.string()).max(100).default([]),
  whereToWatch: z.array(z.string()).max(100).default([]),
  tracks: z.array(catalogTrackSchema).max(1000).default([]),
  chapters: z.array(catalogChapterSchema).max(5000).default([]),
  credits: z.array(catalogCreditSchema).max(1000).default([]),
  mediaPhotos: z.array(catalogPhotoSchema).max(30, "A gallery may contain at most 30 images").default([]),
  seasons: z.array(catalogSeasonSchema).max(100).superRefine(uniqueNestedNumbers).default([])
});

export const catalogDraftUpdateSchema = catalogDraftSchema.partial();
export type CatalogDraft = z.infer<typeof catalogDraftSchema>;
export type CatalogDraftUpdate = z.infer<typeof catalogDraftUpdateSchema>;

export const supportsSeasons = (type: MediaType | string) => type === MediaType.TV || type === MediaType.ANIME;

export function normalizeTags(values: string[]) {
  return [...new Set(values
    .map((value) => value.trim().toLowerCase().replaceAll(" ", "-"))
    .filter(Boolean))];
}

export function normalizeWatchSources(values: string[]) {
  return [...new Set(values.map((value) => {
    const separatorIndex = value.indexOf("::");
    const rawProvider = separatorIndex >= 0 ? value.slice(0, separatorIndex) : value;
    const provider = rawProvider.trim().toLowerCase().replaceAll(" ", "-");
    if (!provider) return "";
    const titleUrl = separatorIndex >= 0 ? value.slice(separatorIndex + 2).trim() : "";
    if (!titleUrl) return provider;
    httpUrlSchema.parse(titleUrl);
    return `${provider}::${titleUrl}`;
  }).filter(Boolean))];
}
