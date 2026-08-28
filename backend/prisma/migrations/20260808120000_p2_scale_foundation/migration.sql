ALTER TABLE "MediaItem"
  ADD COLUMN "sourceProvider" TEXT,
  ADD COLUMN "sourceId" TEXT,
  ADD COLUMN "ratingAverage" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "ratingCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastMarkedAt" TIMESTAMP(3);

UPDATE "MediaItem" media
SET
  "ratingAverage" = COALESCE(stats.average, 0),
  "ratingCount" = COALESCE(stats.count, 0)
FROM (
  SELECT "mediaItemId", AVG(score)::DOUBLE PRECISION AS average, COUNT(*)::INTEGER AS count
  FROM "Rating"
  GROUP BY "mediaItemId"
) stats
WHERE media.id = stats."mediaItemId";

UPDATE "MediaItem" media
SET "lastMarkedAt" = stats.marked_at
FROM (
  SELECT "mediaItemId", MAX("updatedAt") AS marked_at
  FROM "Bookmark"
  GROUP BY "mediaItemId"
) stats
WHERE media.id = stats."mediaItemId";

UPDATE "MediaItem"
SET
  "sourceProvider" = CASE
    WHEN "externalUrl" ~* 'themoviedb\.org/movie/[0-9]+' THEN 'tmdb_movie'
    WHEN "externalUrl" ~* 'themoviedb\.org/tv/[0-9]+' THEN 'tmdb_tv'
    WHEN "externalUrl" ~* 'musicbrainz\.org/release/[0-9a-f-]+' THEN 'musicbrainz_release'
    WHEN "externalUrl" ~* 'openlibrary\.org/works/[^/?#]+' THEN 'openlibrary_work'
    WHEN "externalUrl" ~* 'openlibrary\.org/books/[^/?#]+' THEN 'openlibrary_book'
    WHEN "externalUrl" ~* 'myanimelist\.net/anime/[0-9]+' THEN 'myanimelist_anime'
    WHEN "externalUrl" ~* 'myanimelist\.net/manga/[0-9]+' THEN 'myanimelist_manga'
    WHEN "externalUrl" ~* 'mydramalist\.com/[0-9]+-' THEN 'mydramalist_title'
  END,
  "sourceId" = CASE
    WHEN "externalUrl" ~* 'themoviedb\.org/(movie|tv)/[0-9]+' THEN substring("externalUrl" from '(?i)themoviedb\.org/(?:movie|tv)/([0-9]+)')
    WHEN "externalUrl" ~* 'musicbrainz\.org/release/[0-9a-f-]+' THEN lower(substring("externalUrl" from '(?i)musicbrainz\.org/release/([0-9a-f-]+)'))
    WHEN "externalUrl" ~* 'openlibrary\.org/(works|books)/[^/?#]+' THEN upper(substring("externalUrl" from '(?i)openlibrary\.org/(?:works|books)/([^/?#]+)'))
    WHEN "externalUrl" ~* 'myanimelist\.net/(anime|manga)/[0-9]+' THEN substring("externalUrl" from '(?i)myanimelist\.net/(?:anime|manga)/([0-9]+)')
    WHEN "externalUrl" ~* 'mydramalist\.com/[0-9]+-' THEN substring("externalUrl" from '(?i)mydramalist\.com/([0-9]+)-')
  END
WHERE "externalUrl" IS NOT NULL;

WITH duplicates AS (
  SELECT id, row_number() OVER (PARTITION BY "sourceProvider", "sourceId" ORDER BY "createdAt", id) AS row_number
  FROM "MediaItem"
  WHERE "sourceProvider" IS NOT NULL AND "sourceId" IS NOT NULL
)
UPDATE "MediaItem" media
SET "sourceProvider" = NULL, "sourceId" = NULL
FROM duplicates
WHERE media.id = duplicates.id AND duplicates.row_number > 1;

CREATE UNIQUE INDEX "MediaItem_sourceProvider_sourceId_key" ON "MediaItem"("sourceProvider", "sourceId");
CREATE INDEX "MediaItem_pending_ratingAverage_ratingCount_createdAt_idx" ON "MediaItem"("pending", "ratingAverage" DESC, "ratingCount" DESC, "createdAt" DESC);
CREATE INDEX "MediaItem_pending_lastMarkedAt_createdAt_idx" ON "MediaItem"("pending", "lastMarkedAt" DESC, "createdAt" DESC);
CREATE INDEX "MediaItem_tags_gin_idx" ON "MediaItem" USING GIN ("tags");
CREATE INDEX "MediaItem_toneTags_gin_idx" ON "MediaItem" USING GIN ("toneTags");
CREATE INDEX "MediaItem_representationTags_gin_idx" ON "MediaItem" USING GIN ("representationTags");

CREATE OR REPLACE FUNCTION assign_media_source_identity()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW."externalUrl" IS DISTINCT FROM OLD."externalUrl" THEN
    NEW."sourceProvider" := CASE
      WHEN NEW."externalUrl" ~* 'themoviedb\.org/movie/[0-9]+' THEN 'tmdb_movie'
      WHEN NEW."externalUrl" ~* 'themoviedb\.org/tv/[0-9]+' THEN 'tmdb_tv'
      WHEN NEW."externalUrl" ~* 'musicbrainz\.org/release/[0-9a-f-]+' THEN 'musicbrainz_release'
      WHEN NEW."externalUrl" ~* 'openlibrary\.org/works/[^/?#]+' THEN 'openlibrary_work'
      WHEN NEW."externalUrl" ~* 'openlibrary\.org/books/[^/?#]+' THEN 'openlibrary_book'
      WHEN NEW."externalUrl" ~* 'myanimelist\.net/anime/[0-9]+' THEN 'myanimelist_anime'
      WHEN NEW."externalUrl" ~* 'myanimelist\.net/manga/[0-9]+' THEN 'myanimelist_manga'
      WHEN NEW."externalUrl" ~* 'mydramalist\.com/[0-9]+-' THEN 'mydramalist_title'
      ELSE NULL
    END;
    NEW."sourceId" := CASE
      WHEN NEW."externalUrl" ~* 'themoviedb\.org/(movie|tv)/[0-9]+' THEN substring(NEW."externalUrl" from '(?i)themoviedb\.org/(?:movie|tv)/([0-9]+)')
      WHEN NEW."externalUrl" ~* 'musicbrainz\.org/release/[0-9a-f-]+' THEN lower(substring(NEW."externalUrl" from '(?i)musicbrainz\.org/release/([0-9a-f-]+)'))
      WHEN NEW."externalUrl" ~* 'openlibrary\.org/(works|books)/[^/?#]+' THEN upper(substring(NEW."externalUrl" from '(?i)openlibrary\.org/(?:works|books)/([^/?#]+)'))
      WHEN NEW."externalUrl" ~* 'myanimelist\.net/(anime|manga)/[0-9]+' THEN substring(NEW."externalUrl" from '(?i)myanimelist\.net/(?:anime|manga)/([0-9]+)')
      WHEN NEW."externalUrl" ~* 'mydramalist\.com/[0-9]+-' THEN substring(NEW."externalUrl" from '(?i)mydramalist\.com/([0-9]+)-')
      ELSE NULL
    END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "MediaItem_assign_source_identity"
BEFORE INSERT OR UPDATE OF "externalUrl" ON "MediaItem"
FOR EACH ROW EXECUTE FUNCTION assign_media_source_identity();

CREATE OR REPLACE FUNCTION refresh_media_rating_summary(target_id TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE "MediaItem"
  SET
    "ratingAverage" = COALESCE((SELECT AVG(score)::DOUBLE PRECISION FROM "Rating" WHERE "mediaItemId" = target_id), 0),
    "ratingCount" = (SELECT COUNT(*)::INTEGER FROM "Rating" WHERE "mediaItemId" = target_id)
  WHERE id = target_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION media_rating_summary_trigger()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM refresh_media_rating_summary(COALESCE(NEW."mediaItemId", OLD."mediaItemId"));
  IF TG_OP = 'UPDATE' AND NEW."mediaItemId" <> OLD."mediaItemId" THEN
    PERFORM refresh_media_rating_summary(OLD."mediaItemId");
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Rating_refresh_media_summary"
AFTER INSERT OR UPDATE OR DELETE ON "Rating"
FOR EACH ROW EXECUTE FUNCTION media_rating_summary_trigger();

CREATE OR REPLACE FUNCTION refresh_media_marked_at(target_id TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE "MediaItem"
  SET "lastMarkedAt" = (SELECT MAX("updatedAt") FROM "Bookmark" WHERE "mediaItemId" = target_id)
  WHERE id = target_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION media_marked_at_trigger()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM refresh_media_marked_at(COALESCE(NEW."mediaItemId", OLD."mediaItemId"));
  IF TG_OP = 'UPDATE' AND NEW."mediaItemId" <> OLD."mediaItemId" THEN
    PERFORM refresh_media_marked_at(OLD."mediaItemId");
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Bookmark_refresh_media_marked_at"
AFTER INSERT OR UPDATE OR DELETE ON "Bookmark"
FOR EACH ROW EXECUTE FUNCTION media_marked_at_trigger();

ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

CREATE TABLE "OutboxEvent" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "dedupeKey" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedAt" TIMESTAMP(3),
  "processedAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OutboxEvent_attempts_check" CHECK ("attempts" >= 0)
);

CREATE UNIQUE INDEX "OutboxEvent_dedupeKey_key" ON "OutboxEvent"("dedupeKey");
CREATE INDEX "OutboxEvent_status_availableAt_createdAt_idx" ON "OutboxEvent"("status", "availableAt", "createdAt");
CREATE INDEX "OutboxEvent_processedAt_idx" ON "OutboxEvent"("processedAt");
