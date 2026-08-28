ALTER TABLE "TvSeason"
ADD COLUMN "episodeCount" INTEGER;

UPDATE "TvSeason" AS season
SET "episodeCount" = (
  SELECT COUNT(*)::INTEGER
  FROM "TvEpisode" AS episode
  WHERE episode."seasonId" = season."id"
);
