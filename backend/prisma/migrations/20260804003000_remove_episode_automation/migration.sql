DELETE FROM "Notification" WHERE "type" = 'NEW_EPISODE';

DROP INDEX IF EXISTS "MediaItem_type_episodeSource_episodeSourceId_idx";

ALTER TABLE "MediaItem"
  DROP COLUMN IF EXISTS "episodeSource",
  DROP COLUMN IF EXISTS "episodeSourceId",
  DROP COLUMN IF EXISTS "episodesSyncedAt",
  DROP COLUMN IF EXISTS "episodeSyncError";

ALTER TABLE "User" DROP COLUMN IF EXISTS "notifyNewEpisodes";
ALTER TABLE "TvEpisode" DROP COLUMN IF EXISTS "notifiedAt";

ALTER TYPE "NotificationType" RENAME TO "NotificationType_with_episode";
CREATE TYPE "NotificationType" AS ENUM ('REVIEW_LIKED', 'THREAD_REPLIED', 'NEW_ARTICLE');
ALTER TABLE "Notification"
  ALTER COLUMN "type" TYPE "NotificationType"
  USING ("type"::text::"NotificationType");
DROP TYPE "NotificationType_with_episode";
