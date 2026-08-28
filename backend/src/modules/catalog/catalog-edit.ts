import type { MediaItem, Prisma } from "@prisma/client";
import { z } from "zod";
import { catalogDraftSchema, normalizeTags, normalizeWatchSources } from "./catalog-draft.js";

export const catalogEditSchema = catalogDraftSchema.pick({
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
}).partial().strict().refine((value) => Object.keys(value).length > 0, "Include at least one editable field");

export type CatalogEdit = z.infer<typeof catalogEditSchema>;

export const catalogEditFields = [
  "title",
  "originalTitle",
  "creator",
  "description",
  "coverImageUrl",
  "externalUrl",
  "releaseYear",
  "runtimeMinutes",
  "completedSeasons",
  "prominence",
  "tags",
  "country",
  "representationTags",
  "toneTags",
  "whereToWatch"
] as const satisfies ReadonlyArray<keyof CatalogEdit>;

export type EditableMediaItem = Pick<MediaItem, (typeof catalogEditFields)[number]>;

export function normalizeCatalogEdit(input: CatalogEdit): CatalogEdit {
  return {
    ...input,
    ...(input.tags !== undefined ? { tags: normalizeTags(input.tags) } : {}),
    ...(input.representationTags !== undefined ? { representationTags: normalizeTags(input.representationTags) } : {}),
    ...(input.toneTags !== undefined ? { toneTags: normalizeTags(input.toneTags) } : {}),
    ...(input.whereToWatch !== undefined ? { whereToWatch: normalizeWatchSources(input.whereToWatch) } : {})
  };
}

export function changedCatalogEdit(existing: EditableMediaItem, input: CatalogEdit): CatalogEdit {
  return Object.fromEntries(Object.entries(input).filter(([field, value]) => (
    JSON.stringify(existing[field as keyof EditableMediaItem]) !== JSON.stringify(value)
  ))) as CatalogEdit;
}

export function catalogEditJson(input: CatalogEdit): Prisma.InputJsonObject {
  return input as Prisma.InputJsonObject;
}
