-- Spec 42: the grades become the NCTB primary classes (requirements §12 resolution 9).
-- Postgres cannot drop an enum value and NURSERY/KG1/KG2 have no one-to-one successor, so a new
-- type replaces the old one. Every old value maps to CLASS_1 (spec 42 D1, D2); no production
-- child data existed when this ran. These are small curriculum tables, so the rewrite's lock is
-- brief, and ALTER COLUMN TYPE rebuilds the gradeLevels GIN indexes itself.

CREATE TYPE "GradeLevel_new" AS ENUM ('CLASS_1', 'CLASS_2', 'CLASS_3', 'CLASS_4', 'CLASS_5');

ALTER TABLE "ChildProfile" ALTER COLUMN "gradeLevel" TYPE "GradeLevel_new"
  USING ('CLASS_1')::"GradeLevel_new";

-- Ages 3–5 are outside the new 6–10 range the API validates, so a mapped child could not be edited
-- without first changing an age the parent never touched. Raise them to the youngest Class 1 age.
UPDATE "ChildProfile" SET "age" = 6 WHERE "age" < 6;

-- An empty array stays empty and NULL stays NULL; anything else collapses to {CLASS_1}.
ALTER TABLE "Subject" ALTER COLUMN "gradeLevels" TYPE "GradeLevel_new"[]
  USING (CASE WHEN cardinality("gradeLevels") > 0 THEN '{CLASS_1}' ELSE "gradeLevels"::text[] END)::"GradeLevel_new"[];

ALTER TABLE "Topic" ALTER COLUMN "gradeLevels" TYPE "GradeLevel_new"[]
  USING (CASE WHEN cardinality("gradeLevels") > 0 THEN '{CLASS_1}' ELSE "gradeLevels"::text[] END)::"GradeLevel_new"[];

ALTER TABLE "Lesson" ALTER COLUMN "gradeLevels" TYPE "GradeLevel_new"[]
  USING (CASE WHEN cardinality("gradeLevels") > 0 THEN '{CLASS_1}' ELSE "gradeLevels"::text[] END)::"GradeLevel_new"[];

ALTER TABLE "Story" ALTER COLUMN "gradeLevels" TYPE "GradeLevel_new"[]
  USING (CASE WHEN cardinality("gradeLevels") > 0 THEN '{CLASS_1}' ELSE "gradeLevels"::text[] END)::"GradeLevel_new"[];

DROP TYPE "GradeLevel";
ALTER TYPE "GradeLevel_new" RENAME TO "GradeLevel";
