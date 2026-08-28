ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "authVersion" INTEGER NOT NULL DEFAULT 0;

-- Keep the oldest copy if historical races produced duplicate reports before
-- the database-level uniqueness rule existed.
DELETE FROM "Report" newer
USING "Report" older
WHERE newer."reporterId" = older."reporterId"
  AND newer."targetType" = older."targetType"
  AND newer."targetId" = older."targetId"
  AND (
    newer."createdAt" > older."createdAt"
    OR (newer."createdAt" = older."createdAt" AND newer."id" > older."id")
  );

CREATE UNIQUE INDEX IF NOT EXISTS "Report_reporterId_targetType_targetId_key"
  ON "Report"("reporterId", "targetType", "targetId");

CREATE INDEX IF NOT EXISTS "MediaItem_pending_createdAt_idx" ON "MediaItem"("pending", "createdAt");
CREATE INDEX IF NOT EXISTS "MediaItem_type_pending_createdAt_idx" ON "MediaItem"("type", "pending", "createdAt");
CREATE INDEX IF NOT EXISTS "MediaItem_submittedById_pending_createdAt_idx" ON "MediaItem"("submittedById", "pending", "createdAt");
CREATE INDEX IF NOT EXISTS "NewsPost_status_publishedAt_idx" ON "NewsPost"("status", "publishedAt");
CREATE INDEX IF NOT EXISTS "ForumCategory_status_createdAt_idx" ON "ForumCategory"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "ForumPost_categoryId_moderationStatus_updatedAt_idx" ON "ForumPost"("categoryId", "moderationStatus", "updatedAt");
CREATE INDEX IF NOT EXISTS "ForumPost_authorId_createdAt_idx" ON "ForumPost"("authorId", "createdAt");
CREATE INDEX IF NOT EXISTS "ForumReply_postId_moderationStatus_createdAt_idx" ON "ForumReply"("postId", "moderationStatus", "createdAt");
CREATE INDEX IF NOT EXISTS "ForumReply_authorId_createdAt_idx" ON "ForumReply"("authorId", "createdAt");
CREATE INDEX IF NOT EXISTS "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Report_targetType_targetId_idx" ON "Report"("targetType", "targetId");
CREATE INDEX IF NOT EXISTS "MediaCredit_personId_billingOrder_idx" ON "MediaCredit"("personId", "billingOrder");
CREATE INDEX IF NOT EXISTS "MediaPhoto_mediaItemId_photoType_sortOrder_idx" ON "MediaPhoto"("mediaItemId", "photoType", "sortOrder");
CREATE INDEX IF NOT EXISTS "ListItem_mediaItemId_createdAt_idx" ON "ListItem"("mediaItemId", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

ALTER TABLE "Rating"
  ADD CONSTRAINT "Rating_score_check" CHECK ("score" BETWEEN 1 AND 5);
ALTER TABLE "MusicTrack"
  ADD CONSTRAINT "MusicTrack_position_check" CHECK ("position" > 0),
  ADD CONSTRAINT "MusicTrack_durationMs_check" CHECK ("durationMs" IS NULL OR "durationMs" >= 0);
ALTER TABLE "BookChapter"
  ADD CONSTRAINT "BookChapter_position_check" CHECK ("position" > 0);
ALTER TABLE "TvSeason"
  ADD CONSTRAINT "TvSeason_seasonNumber_check" CHECK ("seasonNumber" > 0),
  ADD CONSTRAINT "TvSeason_episodeCount_check" CHECK ("episodeCount" IS NULL OR "episodeCount" >= 0);
ALTER TABLE "TvEpisode"
  ADD CONSTRAINT "TvEpisode_episodeNumber_check" CHECK ("episodeNumber" > 0);

CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT,
  "requestId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_targetType_targetId_createdAt_idx" ON "AuditLog"("targetType", "targetId", "createdAt");
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

CREATE TABLE "ImportRun" (
  "id" TEXT NOT NULL,
  "command" TEXT NOT NULL,
  "sourceFile" TEXT,
  "status" TEXT NOT NULL DEFAULT 'running',
  "summary" JSONB,
  "error" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "ImportRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ImportRun_status_startedAt_idx" ON "ImportRun"("status", "startedAt");
CREATE INDEX "ImportRun_command_startedAt_idx" ON "ImportRun"("command", "startedAt");
