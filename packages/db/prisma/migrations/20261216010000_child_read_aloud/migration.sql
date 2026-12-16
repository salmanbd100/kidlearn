-- Spec 43: a per-child read-aloud preference (FR-PROF-08), on for Class 1–2 and off for Class 3–5.
-- The default only backfills existing rows and is dropped at the end: from here on the server
-- chooses the value at creation (`defaultReadAloud`), so a missing one is a bug, not a silent true.
ALTER TABLE "ChildProfile" ADD COLUMN "readAloud" BOOLEAN NOT NULL DEFAULT true;

UPDATE "ChildProfile" SET "readAloud" = false WHERE "gradeLevel" IN ('CLASS_3', 'CLASS_4', 'CLASS_5');

ALTER TABLE "ChildProfile" ALTER COLUMN "readAloud" DROP DEFAULT;
