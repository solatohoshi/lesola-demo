ALTER TABLE "MediaItem" ADD COLUMN "slug" TEXT;

CREATE OR REPLACE FUNCTION public.media_slug_base(value TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
AS $$
  SELECT trim(BOTH '-' FROM left(regexp_replace(lower(coalesce(value, '')), '[^a-z0-9]+', '-', 'g'), 140));
$$;

DO $$
DECLARE
  media_record RECORD;
  base_slug TEXT;
  candidate_slug TEXT;
  short_id TEXT;
  collision_number INTEGER;
BEGIN
  FOR media_record IN
    SELECT "id", "title"
    FROM "MediaItem"
    ORDER BY "createdAt", "id"
  LOOP
    base_slug := public.media_slug_base(media_record."title");
    IF base_slug = '' THEN
      base_slug := 'media';
    END IF;

    candidate_slug := base_slug;
    short_id := right(media_record."id", 8);
    collision_number := 1;

    WHILE EXISTS (SELECT 1 FROM "MediaItem" WHERE "slug" = candidate_slug) LOOP
      candidate_slug := left(base_slug, 130) || '-' || short_id;
      IF collision_number > 1 THEN
        candidate_slug := left(candidate_slug, 145) || '-' || collision_number::TEXT;
      END IF;
      collision_number := collision_number + 1;
    END LOOP;

    UPDATE "MediaItem"
    SET "slug" = candidate_slug
    WHERE "id" = media_record."id";
  END LOOP;
END;
$$;

ALTER TABLE "MediaItem"
  ALTER COLUMN "slug" SET NOT NULL,
  ALTER COLUMN "slug" SET DEFAULT '';

CREATE UNIQUE INDEX "MediaItem_slug_key" ON "MediaItem"("slug");

CREATE OR REPLACE FUNCTION public.assign_media_slug()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  base_slug TEXT;
  candidate_slug TEXT;
  short_id TEXT;
  collision_number INTEGER;
BEGIN
  IF NEW."slug" IS NOT NULL AND btrim(NEW."slug") <> '' THEN
    RETURN NEW;
  END IF;

  base_slug := public.media_slug_base(NEW."title");
  IF base_slug = '' THEN
    base_slug := 'media';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(base_slug));

  candidate_slug := base_slug;
  short_id := right(NEW."id", 8);
  collision_number := 1;

  WHILE EXISTS (
    SELECT 1
    FROM "MediaItem"
    WHERE "slug" = candidate_slug
      AND "id" <> NEW."id"
  ) LOOP
    candidate_slug := left(base_slug, 130) || '-' || short_id;
    IF collision_number > 1 THEN
      candidate_slug := left(candidate_slug, 145) || '-' || collision_number::TEXT;
    END IF;
    collision_number := collision_number + 1;
  END LOOP;

  NEW."slug" := candidate_slug;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "MediaItem_assign_slug"
BEFORE INSERT OR UPDATE OF "slug" ON "MediaItem"
FOR EACH ROW
EXECUTE FUNCTION public.assign_media_slug();
