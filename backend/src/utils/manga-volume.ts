export type MangaVolumeTitle = {
  baseTitle: string;
  volumes: number[];
};

const numberWords: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10
};

function volumeNumbers(first: string, last?: string) {
  const start = Number.parseInt(first, 10);
  const end = last ? Number.parseInt(last, 10) : start;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end - start > 500) return [];
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function parseVolumeSpec(value: string) {
  return value.split(",").flatMap((part) => {
    const range = part.trim().match(/^0*(\d+)(?:\s*[-–—]\s*0*(\d+))?$/u);
    return range ? volumeNumbers(range[1], range[2]) : [];
  });
}

function cleanBaseTitle(value: string) {
  return value.trim().replace(/[,:;\s]+$/u, "").trim();
}

/**
 * Reads common English-edition manga volume titles. A title without clear
 * volume information returns null so numbered works are not accidentally
 * treated as a series.
 */
export function parseMangaVolumeTitle(title: string): MangaVolumeTitle | null {
  const trimmed = title.trim();

  // Prefer a romanized title in brackets when every volume has a different
  // Japanese prefix, e.g. "ささめきこと 2 [Sasameki Koto, Vol. 2]".
  const bracketAlias = trimmed.match(/\[([^\]]*(?:vol(?:ume)?\.?|tome)\s*\d+[^\]]*)\]\s*$/iu)?.[1];
  if (bracketAlias) {
    const parsedAlias = parseMangaVolumeTitle(bracketAlias);
    if (parsedAlias) return parsedAlias;
  }

  const explicit = trimmed.match(/^(.*?)(?:,\s*|\s+)(?:vol(?:ume)?\.?|tome)\s*((?:0*\d+(?:\s*[-–—]\s*0*\d+)?)(?:\s*,\s*0*\d+(?:\s*[-–—]\s*0*\d+)?)*)(?:\s*(?:\([^)]*\)|:\s*.*))?\s*$/iu);
  if (explicit) {
    const baseTitle = cleanBaseTitle(explicit[1]);
    const volumes = parseVolumeSpec(explicit[2]);
    if (baseTitle && volumes.length) return { baseTitle, volumes };
  }

  const bookWord = trimmed.match(/^(.*?)(?:,|:)\s*book\s+(one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*\([^)]*\))?\s*$/iu);
  if (bookWord) {
    const baseTitle = cleanBaseTitle(bookWord[1]);
    const volume = numberWords[bookWord[2].toLowerCase()];
    if (baseTitle && volume) return { baseTitle, volumes: [volume] };
  }

  const numberedSeries = trimmed.match(/^(.*?)\s*\([^)]*?,?\s*#\s*0*(\d+)\)\s*$/u);
  if (numberedSeries) {
    const parentheticalTitle = trimmed.match(/\(([^,()]+),\s*#\s*\d+\)\s*$/u)?.[1];
    const baseTitle = cleanBaseTitle(parentheticalTitle ?? numberedSeries[1]);
    if (baseTitle) return { baseTitle, volumes: [Number.parseInt(numberedSeries[2], 10)] };
  }

  return null;
}

export function mangaSeriesKey(title: string) {
  const baseTitle = parseMangaVolumeTitle(title)?.baseTitle ?? title.trim();
  return baseTitle
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function formatMangaVolumeTitle(baseTitle: string, rawVolumes: Iterable<number>) {
  const volumes = [...new Set(rawVolumes)].filter((value) => Number.isSafeInteger(value) && value > 0).sort((a, b) => a - b);
  if (!volumes.length) return baseTitle.trim();

  const ranges: string[] = [];
  let start = volumes[0];
  let end = start;
  for (const volume of volumes.slice(1)) {
    if (volume === end + 1) {
      end = volume;
      continue;
    }
    ranges.push(start === end ? `${start}` : `${start}–${end}`);
    start = volume;
    end = volume;
  }
  ranges.push(start === end ? `${start}` : `${start}–${end}`);
  return `${baseTitle.trim()}, Vol. ${ranges.join(", ")}`;
}

export function combineMangaVolumeTitles(titles: Iterable<string>) {
  const parsed = [...titles].map(parseMangaVolumeTitle).filter((value): value is MangaVolumeTitle => value !== null);
  if (!parsed.length) return null;
  const key = mangaSeriesKey(parsed[0].baseTitle);
  if (parsed.some((item) => mangaSeriesKey(item.baseTitle) !== key)) return null;
  return formatMangaVolumeTitle(parsed[0].baseTitle, parsed.flatMap((item) => item.volumes));
}

type MangaCatalogItem = { type: string; title: string; creator?: string | null };

export function collapseMangaVolumeItems<T extends MangaCatalogItem>(items: T[]) {
  const collapsed: T[] = [];
  const groupIndexes = new Map<string, number>();
  const groupVolumes = new Map<string, Set<number>>();

  for (const item of items) {
    const parsed = item.type === "MANGA" ? parseMangaVolumeTitle(item.title) : null;
    if (!parsed) {
      collapsed.push(item);
      continue;
    }

    const creatorKey = item.creator?.normalize("NFKC").toLocaleLowerCase("en").trim() ?? "";
    const groupKey = `${mangaSeriesKey(parsed.baseTitle)}\u0000${creatorKey}`;
    const existingIndex = groupIndexes.get(groupKey);
    if (existingIndex === undefined) {
      const volumes = new Set(parsed.volumes);
      groupIndexes.set(groupKey, collapsed.length);
      groupVolumes.set(groupKey, volumes);
      collapsed.push({ ...item, title: formatMangaVolumeTitle(parsed.baseTitle, volumes) });
      continue;
    }

    const volumes = groupVolumes.get(groupKey)!;
    parsed.volumes.forEach((volume) => volumes.add(volume));
    const existing = collapsed[existingIndex];
    collapsed[existingIndex] = { ...existing, title: formatMangaVolumeTitle(parseMangaVolumeTitle(existing.title)!.baseTitle, volumes) };
  }

  return collapsed;
}
