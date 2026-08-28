DROP INDEX IF EXISTS "MediaItem_externalSource_externalId_key";

ALTER TABLE "MediaItem"
DROP COLUMN IF EXISTS "externalSource",
DROP COLUMN IF EXISTS "externalId",
DROP COLUMN IF EXISTS "sourcePayload";
