import { describe, expect, it } from "vitest";
import { catalogEditSchema, changedCatalogEdit, normalizeCatalogEdit, type EditableMediaItem } from "./catalog-edit.js";

const existing: EditableMediaItem = {
  title: "Existing title",
  originalTitle: null,
  creator: "Existing creator",
  description: null,
  coverImageUrl: null,
  externalUrl: null,
  releaseYear: 2024,
  runtimeMinutes: null,
  completedSeasons: null,
  prominence: null,
  tags: ["literary-fiction"],
  country: "Canada",
  representationTags: ["sapphic"],
  toneTags: [],
  whereToWatch: []
};

describe("catalog edits", () => {
  it("normalizes member-editable tags and provider links", () => {
    const input = catalogEditSchema.parse({
      tags: [" Literary Fiction ", "Literary Fiction"],
      representationTags: ["Queer Women"],
      whereToWatch: [" Kobo :: https://www.kobo.com/example "]
    });

    expect(normalizeCatalogEdit(input)).toEqual({
      tags: ["literary-fiction"],
      representationTags: ["queer-women"],
      whereToWatch: ["kobo::https://www.kobo.com/example"]
    });
  });

  it("stores only fields that differ from the public item", () => {
    expect(changedCatalogEdit(existing, {
      title: "Existing title",
      creator: "Corrected creator",
      country: null,
      tags: ["literary-fiction"]
    })).toEqual({ creator: "Corrected creator", country: null });
  });

  it("rejects empty and admin-only edit payloads", () => {
    expect(() => catalogEditSchema.parse({})).toThrow();
    expect(() => catalogEditSchema.parse({ type: "MOVIE" })).toThrow();
    expect(() => catalogEditSchema.parse({ seasons: [] })).toThrow();
  });
});
