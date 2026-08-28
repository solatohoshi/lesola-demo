ALTER TABLE "MediaItem"
ADD COLUMN "externalSource" TEXT,
ADD COLUMN "externalId" TEXT,
ADD COLUMN "sourcePayload" JSONB;

CREATE UNIQUE INDEX "MediaItem_externalSource_externalId_key" ON "MediaItem"("externalSource", "externalId");
