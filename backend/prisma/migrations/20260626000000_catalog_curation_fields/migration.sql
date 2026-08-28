ALTER TABLE "MediaItem"
ADD COLUMN "representationTags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "toneTags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "sapphicRelevance" TEXT NOT NULL DEFAULT 'unknown',
ADD COLUMN "relationshipRole" TEXT NOT NULL DEFAULT 'not_applicable',
ADD COLUMN "curationStatus" TEXT NOT NULL DEFAULT 'candidate',
ADD COLUMN "curatorNote" TEXT;
