UPDATE "MediaItem"
SET
  "tags" = array_remove(array_remove("tags", 'sapphic'), 'lesbian'),
  "representationTags" = array_remove(array_remove("representationTags", 'sapphic'), 'lesbian')
WHERE
  "tags" && ARRAY['sapphic', 'lesbian']::TEXT[]
  OR "representationTags" && ARRAY['sapphic', 'lesbian']::TEXT[];
