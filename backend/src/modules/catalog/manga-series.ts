import { MediaType } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { mangaSeriesKey, parseMangaVolumeTitle } from "../../utils/manga-volume.js";

function creatorsMatch(left: string | null | undefined, right: string | null | undefined) {
  if (!left || !right) return true;
  return left.normalize("NFKC").toLocaleLowerCase("en").trim() === right.normalize("NFKC").toLocaleLowerCase("en").trim();
}

export async function findExistingMangaSeries(type: string, title: string, creator?: string | null, excludeId?: string) {
  const parsed = type === MediaType.MANGA ? parseMangaVolumeTitle(title) : null;
  if (!parsed) return null;

  const candidates = await prisma.mediaItem.findMany({
    where: { type: MediaType.MANGA, id: excludeId ? { not: excludeId } : undefined },
    select: { id: true, title: true, creator: true }
  });
  const seriesKey = mangaSeriesKey(parsed.baseTitle);
  return candidates.find((candidate) => mangaSeriesKey(candidate.title) === seriesKey && creatorsMatch(candidate.creator, creator)) ?? null;
}
