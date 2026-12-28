-- In-app AI authoring is gone (spec 50). The job link was what made unreviewed AI content unpublishable, so
-- dropping it while a draft still waits for that review would silently turn the draft into ordinary content.
-- Approve or reject what is waiting, on the version that still has the AI Queue, and run this again.
DO $$
DECLARE
  waiting integer;
BEGIN
  SELECT count(*) INTO waiting
  FROM "AIGenerationJob" job
  WHERE job."status" IN ('pending', 'generating', 'awaiting_review')
    AND (
      EXISTS (SELECT 1 FROM "Lesson" WHERE "aiJobId" = job."id")
      OR EXISTS (SELECT 1 FROM "Quiz" WHERE "aiJobId" = job."id")
      OR EXISTS (SELECT 1 FROM "QuizQuestion" WHERE "aiJobId" = job."id")
      OR EXISTS (SELECT 1 FROM "Activity" WHERE "aiJobId" = job."id")
      OR EXISTS (SELECT 1 FROM "Story" WHERE "aiJobId" = job."id")
      OR EXISTS (SELECT 1 FROM "MediaAsset" WHERE "aiJobId" = job."id")
    );

  IF waiting > 0 THEN
    RAISE EXCEPTION '% AI job(s) with linked content are still awaiting review; decide them in the AI Queue first', waiting;
  END IF;
END $$;

-- DropForeignKey
ALTER TABLE "AdminAccessToken" DROP CONSTRAINT "AdminAccessToken_adminId_fkey";

-- DropForeignKey
ALTER TABLE "MediaAsset" DROP CONSTRAINT "MediaAsset_aiJobId_fkey";

-- DropForeignKey
ALTER TABLE "Lesson" DROP CONSTRAINT "Lesson_aiJobId_fkey";

-- DropForeignKey
ALTER TABLE "Activity" DROP CONSTRAINT "Activity_aiJobId_fkey";

-- DropForeignKey
ALTER TABLE "Quiz" DROP CONSTRAINT "Quiz_aiJobId_fkey";

-- DropForeignKey
ALTER TABLE "QuizQuestion" DROP CONSTRAINT "QuizQuestion_aiJobId_fkey";

-- DropForeignKey
ALTER TABLE "Story" DROP CONSTRAINT "Story_aiJobId_fkey";

-- DropForeignKey
ALTER TABLE "AIGenerationJob" DROP CONSTRAINT "AIGenerationJob_reviewerId_fkey";

-- DropForeignKey
ALTER TABLE "AIGenerationJob" DROP CONSTRAINT "AIGenerationJob_requestedById_fkey";

-- DropForeignKey
ALTER TABLE "AIProviderCall" DROP CONSTRAINT "AIProviderCall_jobId_fkey";

-- DropForeignKey
ALTER TABLE "CharacterSheet" DROP CONSTRAINT "CharacterSheet_worldId_fkey";

-- DropIndex
DROP INDEX "MediaAsset_aiJobId_idx";

-- DropIndex
DROP INDEX "Lesson_aiJobId_idx";

-- DropIndex
DROP INDEX "Activity_aiJobId_idx";

-- DropIndex
DROP INDEX "Quiz_aiJobId_idx";

-- DropIndex
DROP INDEX "QuizQuestion_aiJobId_idx";

-- DropIndex
DROP INDEX "Story_aiJobId_idx";

-- AlterTable
ALTER TABLE "MediaAsset" DROP COLUMN "aiJobId";

-- AlterTable
ALTER TABLE "Lesson" DROP COLUMN "aiJobId";

-- AlterTable
ALTER TABLE "Activity" DROP COLUMN "aiJobId";

-- AlterTable
ALTER TABLE "Quiz" DROP COLUMN "aiJobId";

-- AlterTable
ALTER TABLE "QuizQuestion" DROP COLUMN "aiJobId";

-- AlterTable
ALTER TABLE "Story" DROP COLUMN "aiJobId";

-- AlterTable
ALTER TABLE "StoryPage" DROP COLUMN "illustrationPrompt";

-- AlterTable
ALTER TABLE "WeeklyReport" DROP COLUMN "aiNote";

-- DropTable
DROP TABLE "AdminAccessToken";

-- DropTable
DROP TABLE "AIGenerationJob";

-- DropTable
DROP TABLE "AIProviderCall";

-- DropTable
DROP TABLE "CharacterSheet";

-- DropEnum
DROP TYPE "AIJobType";

-- DropEnum
DROP TYPE "AIJobSource";

-- DropEnum
DROP TYPE "AIProvider";

-- DropEnum
DROP TYPE "AIProviderCallOutcome";

-- DropEnum
DROP TYPE "AIJobStatus";

-- DropEnum
DROP TYPE "AIReviewDecision";

