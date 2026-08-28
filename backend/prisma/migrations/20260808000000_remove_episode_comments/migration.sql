-- Episode discussions are intentionally removed from the product. Existing
-- episode-comment reports and comments are deleted before the enum is narrowed.
DELETE FROM "Report" WHERE "targetType" = 'EPISODE_COMMENT';
DROP TABLE IF EXISTS "EpisodeComment";

ALTER TYPE "ReportTargetType" RENAME TO "ReportTargetType_with_episode_comment";
CREATE TYPE "ReportTargetType" AS ENUM ('FORUM_POST', 'FORUM_REPLY', 'REVIEW', 'MEDIA_ITEM');
ALTER TABLE "Report"
  ALTER COLUMN "targetType" TYPE "ReportTargetType"
  USING ("targetType"::text::"ReportTargetType");
DROP TYPE "ReportTargetType_with_episode_comment";
