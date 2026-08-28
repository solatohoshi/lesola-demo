ALTER TABLE "MediaItem"
ADD COLUMN "episodeSource" TEXT,
ADD COLUMN "episodeSourceId" TEXT,
ADD COLUMN "episodesSyncedAt" TIMESTAMP(3),
ADD COLUMN "episodeSyncError" TEXT;

CREATE INDEX "MediaItem_type_episodeSource_episodeSourceId_idx"
ON "MediaItem"("type", "episodeSource", "episodeSourceId");
