-- Subjects replace worlds (spec 54). A world's status hid its lessons and stories, so dropping worlds while one that is
-- not published still holds published content would put that content in front of children unreviewed.
DO $$
DECLARE
  hidden integer;
BEGIN
  SELECT
    (SELECT count(*) FROM "Lesson" l JOIN "World" w ON w."id" = l."worldId"
      WHERE l."status" = 'published' AND w."status" <> 'published')
    + (SELECT count(*) FROM "Story" s JOIN "World" w ON w."id" = s."worldId"
      WHERE s."status" = 'published' AND w."status" <> 'published')
  INTO hidden;

  IF hidden > 0 THEN
    RAISE EXCEPTION '% published lesson(s) or story(ies) are hidden only by their world; publish the world or unpublish them first', hidden;
  END IF;
END $$;

-- AlterTable
ALTER TABLE "Subject"
  ADD COLUMN "palette" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "icon" TEXT NOT NULL DEFAULT 'book',
  ADD COLUMN "mascotAssetId" TEXT;

-- The look of the five seeded subjects, and the character their lessons already showed. A CMS-made subject keeps the defaults.
UPDATE "Subject" subject
SET
  "icon" = look."icon",
  "palette" = jsonb_build_object('primary', look."from", 'secondary', look."to"),
  "mascotAssetId" = (SELECT "mascotAssetId" FROM "World" WHERE "slug" = look."world")
FROM (VALUES
  ('bangla', 'bangla', '#2E7D32', '#A5D6A7', 'jungle'),
  ('english', 'english', '#0277BD', '#80DEEA', 'jungle'),
  ('mathematics', 'numbers', '#E65100', '#FFCC80', 'ocean'),
  ('science', 'science', '#6A1B9A', '#CE93D8', 'space'),
  ('bangladesh-global-studies', 'globe', '#C62828', '#FFAB91', 'jungle')
) AS look("slug", "icon", "from", "to", "world")
WHERE subject."slug" = look."slug";

-- AddForeignKey
ALTER TABLE "Subject" ADD CONSTRAINT "Subject_mascotAssetId_fkey" FOREIGN KEY ("mascotAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE NOT VALID;
ALTER TABLE "Subject" VALIDATE CONSTRAINT "Subject_mascotAssetId_fkey";

-- AlterTable: each drop takes the column's foreign key and indexes with it.
ALTER TABLE "Lesson" DROP COLUMN "worldId";
ALTER TABLE "Story" DROP COLUMN "worldId";

-- DropTable
DROP TABLE "WorldTranslation";
DROP TABLE "World";
