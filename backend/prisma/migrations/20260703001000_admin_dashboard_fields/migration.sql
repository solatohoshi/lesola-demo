ALTER TABLE "NewsPost" ADD COLUMN "slug" TEXT;
ALTER TABLE "NewsPost" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'published';

UPDATE "NewsPost"
SET "slug" = LOWER(REGEXP_REPLACE(REGEXP_REPLACE("title", '[^a-zA-Z0-9]+', '-', 'g'), '(^-|-$)', '', 'g'))
WHERE "slug" IS NULL;

ALTER TABLE "NewsPost" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "NewsPost_slug_key" ON "NewsPost"("slug");

ALTER TABLE "ForumPost" ADD COLUMN "moderationStatus" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "ForumReply" ADD COLUMN "moderationStatus" TEXT NOT NULL DEFAULT 'active';
