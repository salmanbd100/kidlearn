-- Spec 44: a lesson's second step becomes explainer cards instead of a video (requirements §12
-- resolution 10).
--
-- NOT safe for the previous release (runbook.md §3) — deploy in a maintenance window. The rename
-- below is deliberate (spec 44 D2: stored progress keeps its meaning and every step index holds),
-- but the old API's Prisma client knows no 'explain' and cannot write 'video', so it fails on any
-- progress row it touches once this has run; and it selects the dropped video columns. A rollback
-- past this migration needs the reverse rename and the columns restored.
--
-- MediaKind.video stays until migration `drop_media_kind_video` (spec 44 D6), after the
-- `purge:video-assets` script has removed the rows that use it.

ALTER TYPE "LessonStep" RENAME VALUE 'video' TO 'explain';

-- Existing lessons get NULL; the player completes an empty Explain step at once, and publishing
-- from now on requires a valid explainer (409 EXPLAINER_REQUIRED).
ALTER TABLE "Lesson" ADD COLUMN "explainer" JSONB,
ADD COLUMN "explainerSchemaVersion" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "LessonTranslation" DROP CONSTRAINT "LessonTranslation_videoAssetId_fkey";
ALTER TABLE "LessonTranslation" DROP CONSTRAINT "LessonTranslation_videoPosterAssetId_fkey";
ALTER TABLE "LessonTranslation" DROP COLUMN "videoAssetId",
DROP COLUMN "videoPosterAssetId";
