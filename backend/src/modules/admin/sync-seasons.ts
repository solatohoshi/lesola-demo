import { Prisma } from "@prisma/client";

export type SeasonSyncInput = {
  seasonNumber: number;
  title?: string | null;
  airYear?: number | null;
  episodeCount?: number | null;
  episodes: Array<{
    episodeNumber: number;
    title?: string | null;
    synopsis?: string | null;
    airDate?: string | null;
  }>;
};

/** Synchronize an authoritative season payload while preserving IDs for rows
 * whose season/episode numbers still exist. Missing rows are intentionally
 * removed because admin edits and enrichment batches represent a full payload.
 */
export async function syncSeasons(
  tx: Prisma.TransactionClient,
  mediaItemId: string,
  seasons: SeasonSyncInput[]
) {
  const desiredSeasonNumbers = seasons.map((season) => season.seasonNumber);

  for (const season of seasons) {
    const storedSeason = await tx.tvSeason.upsert({
      where: { mediaItemId_seasonNumber: { mediaItemId, seasonNumber: season.seasonNumber } },
      create: {
        mediaItemId,
        seasonNumber: season.seasonNumber,
        title: season.title ?? null,
        airYear: season.airYear ?? null,
        episodeCount: season.episodeCount ?? season.episodes.length
      },
      update: {
        title: season.title ?? null,
        airYear: season.airYear ?? null,
        episodeCount: season.episodeCount ?? season.episodes.length
      }
    });

    const desiredEpisodeNumbers = season.episodes.map((episode) => episode.episodeNumber);
    for (const episode of season.episodes) {
      await tx.tvEpisode.upsert({
        where: {
          seasonId_episodeNumber: {
            seasonId: storedSeason.id,
            episodeNumber: episode.episodeNumber
          }
        },
        create: {
          seasonId: storedSeason.id,
          episodeNumber: episode.episodeNumber,
          title: episode.title ?? null,
          synopsis: episode.synopsis ?? null,
          airDate: episode.airDate ?? null
        },
        update: {
          title: episode.title ?? null,
          synopsis: episode.synopsis ?? null,
          airDate: episode.airDate ?? null
        }
      });
    }

    await tx.tvEpisode.deleteMany({
      where: {
        seasonId: storedSeason.id,
        ...(desiredEpisodeNumbers.length ? { episodeNumber: { notIn: desiredEpisodeNumbers } } : {})
      }
    });
  }

  await tx.tvSeason.deleteMany({
    where: {
      mediaItemId,
      ...(desiredSeasonNumbers.length ? { seasonNumber: { notIn: desiredSeasonNumbers } } : {})
    }
  });
}
