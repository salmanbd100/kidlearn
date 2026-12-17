-- Spec 44 Requirement 7: lessons have no video, so the library stops holding it. Run
-- `pnpm --filter server purge:video-assets --apply` first; this refuses while any video row remains,
-- rather than casting one to a kind it is not.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "MediaAsset" WHERE "kind" = 'video') THEN
    RAISE EXCEPTION 'MediaAsset rows with kind=video remain — run purge:video-assets';
  END IF;
END $$;

-- Postgres cannot drop an enum value, so a new type replaces the old one, as for GradeLevel (spec 42).
CREATE TYPE "MediaKind_new" AS ENUM ('audio', 'image');

ALTER TABLE "MediaAsset" ALTER COLUMN "kind" TYPE "MediaKind_new"
  USING ("kind"::text)::"MediaKind_new";

DROP TYPE "MediaKind";
ALTER TYPE "MediaKind_new" RENAME TO "MediaKind";
