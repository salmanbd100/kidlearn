-- Spec 49: the AI-written parent note, stored without the child's name. A nullable column with no default is a
-- catalogue-only change, so it takes no lock worth avoiding on a table that holds rows (backend.md §3).
ALTER TABLE "WeeklyReport" ADD COLUMN "aiNote" JSONB;
