-- Manga was previously stored as books carrying a manga tag. Promote those
-- records so Books and Manga can be browsed and managed independently.
UPDATE "MediaItem"
SET "type" = 'MANGA'
WHERE "type" = 'BOOK'
  AND 'manga' = ANY("tags");
