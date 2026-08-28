-- Profile identity labels are intentionally not copied into interests: the two
-- fields describe different things and should not be exposed interchangeably.
-- Keep the legacy column in storage for safe rollback/data retention while the
-- application stops selecting or updating it.
ALTER TABLE "User"
ADD COLUMN "interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
