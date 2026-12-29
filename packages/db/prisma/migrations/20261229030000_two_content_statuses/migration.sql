-- One admin writes and publishes everything, so the review statuses and `archived` go: content is a draft or it is
-- published. Everything else becomes a draft, which children already could not see.
--
-- Not safe for the previous release's CMS: its list queries name `archived`, so they fail until the new API is up.
-- Child-facing queries only ever name `published` and keep working. See runbook.md §3.
UPDATE "Subject" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Topic" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Lesson" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Activity" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Quiz" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Story" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Badge" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');
UPDATE "Character" SET "status" = 'draft' WHERE "status" NOT IN ('draft', 'published');

-- AlterEnum
CREATE TYPE "ContentStatus_new" AS ENUM ('draft', 'published');
ALTER TABLE "Subject" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Topic" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Lesson" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Activity" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Quiz" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Story" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Badge" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Character" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Subject" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Topic" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Lesson" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Activity" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Quiz" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Story" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Badge" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TABLE "Character" ALTER COLUMN "status" TYPE "ContentStatus_new" USING ("status"::text::"ContentStatus_new");
ALTER TYPE "ContentStatus" RENAME TO "ContentStatus_old";
ALTER TYPE "ContentStatus_new" RENAME TO "ContentStatus";
DROP TYPE "ContentStatus_old";
ALTER TABLE "Subject" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Topic" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Lesson" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Activity" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Quiz" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Story" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Badge" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "Character" ALTER COLUMN "status" SET DEFAULT 'draft';
