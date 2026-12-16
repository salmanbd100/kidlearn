-- Spec 43: a per-child read-aloud preference (FR-PROF-08), on for Class 1–2 and off for Class 3–5.
-- The default stays for now: the release before this one inserts ChildProfile rows without the column
-- during the deploy and after a rollback (runbook.md §3, "Safe for the previous release"). The server
-- always sets the value itself (`defaultReadAloud`); a later contract migration drops the default.
ALTER TABLE "ChildProfile" ADD COLUMN "readAloud" BOOLEAN NOT NULL DEFAULT true;

UPDATE "ChildProfile" SET "readAloud" = false WHERE "gradeLevel" IN ('CLASS_3', 'CLASS_4', 'CLASS_5');
