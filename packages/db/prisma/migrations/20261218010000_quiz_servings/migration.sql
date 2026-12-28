-- Spec 48: the served set per child and quiz. A new, empty table — plain indexes and validated keys take no lock
-- worth avoiding (backend.md §3).
CREATE TABLE "QuizServing" (
    "id" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "questionIds" TEXT[],
    "band" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuizServing_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "QuizServing_quizId_idx" ON "QuizServing"("quizId");

CREATE UNIQUE INDEX "QuizServing_childId_quizId_key" ON "QuizServing"("childId", "quizId");

ALTER TABLE "QuizServing" ADD CONSTRAINT "QuizServing_childId_fkey" FOREIGN KEY ("childId") REFERENCES "ChildProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "QuizServing" ADD CONSTRAINT "QuizServing_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "QuizServing" ENABLE ROW LEVEL SECURITY;
