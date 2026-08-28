import { describe, expect, it } from "vitest";
import { collapseMangaVolumeItems, combineMangaVolumeTitles, formatMangaVolumeTitle, mangaSeriesKey, parseMangaVolumeTitle } from "./manga-volume.js";

describe("manga volume titles", () => {
  it.each([
    ["Bloom into You, Vol. 4", "Bloom into You", [4]],
    ["Citrus, Vol. 1 (Citrus, #1)", "Citrus", [1]],
    ["From the New World, Volume 2", "From the New World", [2]],
    ["Fleurs bleues, Tome 1 (Fleurs bleues, #1)", "Fleurs bleues", [1]],
    ["Revolutionary Girl Utena, Vol. 3: To Sprout", "Revolutionary Girl Utena", [3]],
    ["Chirality: Book One (Chirality, #1)", "Chirality", [1]],
    ["ささめきこと 2 [Sasameki Koto, Vol. 2]", "Sasameki Koto", [2]],
    ["Citrus, Vol. 1–4", "Citrus", [1, 2, 3, 4]],
    ["From the New World, Vol. 1–3, 5", "From the New World", [1, 2, 3, 5]]
  ])("parses %s", (title, baseTitle, volumes) => {
    expect(parseMangaVolumeTitle(title)).toEqual({ baseTitle, volumes });
  });

  it("leaves ordinary numbered titles alone", () => {
    expect(parseMangaVolumeTitle("12 Days Manga")).toBeNull();
    expect(parseMangaVolumeTitle("Revolutionary Girl Utena: The Adolescence of Utena")).toBeNull();
  });

  it("formats contiguous and missing-volume ranges accurately", () => {
    expect(formatMangaVolumeTitle("Citrus", [4, 1, 2, 3, 2])).toBe("Citrus, Vol. 1–4");
    expect(formatMangaVolumeTitle("From the New World", [1, 2, 3, 5])).toBe("From the New World, Vol. 1–3, 5");
  });

  it("combines equivalent volume titles", () => {
    expect(combineMangaVolumeTitles(["Bloom into You, Vol. 1", "Bloom into You, Vol. 2", "Bloom into You, Vol. 4"]))
      .toBe("Bloom into You, Vol. 1–2, 4");
    expect(mangaSeriesKey("Bloom into You, Vol. 2")).toBe(mangaSeriesKey("Bloom into You, Vol. 1"));
  });

  it("collapses manga volumes while preserving other works and creators", () => {
    const items = collapseMangaVolumeItems([
      { type: "MANGA", title: "Citrus, Vol. 1", creator: "Saburouta", marker: "first" },
      { type: "BOOK", title: "Citrus, Vol. 2", creator: "Saburouta", marker: "book" },
      { type: "MANGA", title: "Citrus, Vol. 3", creator: "Another creator", marker: "other" },
      { type: "MANGA", title: "Citrus, Vol. 2", creator: "Saburouta", marker: "second" }
    ]);

    expect(items).toEqual([
      { type: "MANGA", title: "Citrus, Vol. 1–2", creator: "Saburouta", marker: "first" },
      { type: "BOOK", title: "Citrus, Vol. 2", creator: "Saburouta", marker: "book" },
      { type: "MANGA", title: "Citrus, Vol. 3", creator: "Another creator", marker: "other" }
    ]);
  });
});
