-- The profile now uses interests, and the legacy identity field is no longer
-- selected, updated, or exposed. A pre-migration check confirmed that no local
-- users retain values in this column.
ALTER TABLE "User" DROP COLUMN "identities";
