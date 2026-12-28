import type { ChildProfile, GradeLevel, QuizServing } from "@kidlearn/db";
import { Prisma } from "@kidlearn/db";
import {
  lowestGrade,
  MIX_RECENT_RESPONSES,
  planServedMix,
  type QuizDifficulty,
  seedFrom,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import { withSerializationRetry } from "../../shared/utils/serializable-retry.js";

export interface ServableQuestion {
  id: string;
  sortOrder: number;
  definition: { difficulty?: QuizDifficulty };
}

export interface ServedQuiz {
  quizId: string;
  subjectId: string;
  gradeLevels: readonly GradeLevel[];
}

/**
 * The questions this child is served from the quiz's pool (spec 48 D3): the stored serving while every id in it
 * is still servable, otherwise a fresh mix over the child's recent accuracy in the lesson's subject. `questions`
 * is the servable pool — published and parseable — in any order; the result is in served order.
 */
export async function serveQuizQuestions<Q extends ServableQuestion>(
  child: ChildProfile,
  quiz: ServedQuiz,
  questions: readonly Q[],
): Promise<Q[]> {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const where = {
    childId_quizId: { childId: child.id, quizId: quiz.quizId },
  };
  const isReusable = (serving: QuizServing | null): serving is QuizServing =>
    serving !== null &&
    serving.questionIds.length > 0 &&
    serving.questionIds.every((id) => byId.has(id));

  let serving = await prisma.quizServing.findUnique({ where });
  if (!isReusable(serving)) {
    const accuracy = await readRecentSubjectAccuracy(child.id, quiz.subjectId);
    // Find and write under Serializable, so two tabs opening the lesson at once agree on one set rather than the
    // second overwriting the ids the first is already showing.
    serving = await withSerializationRetry(() =>
      prisma.$transaction(
        async (tx) => {
          const current = await tx.quizServing.findUnique({ where });
          if (isReusable(current)) return current;

          const createdAt = new Date();
          const mix = planServedMix({
            pool: questions.map((question) => ({
              id: question.id,
              difficulty: question.definition.difficulty,
              sortOrder: question.sortOrder,
            })),
            ...accuracy,
            grade: lowestGrade(quiz.gradeLevels, child.gradeLevel),
            seed: seedFrom(child.id, quiz.quizId, createdAt.toISOString()),
          });
          const data = {
            questionIds: mix.questionIds,
            band: mix.band,
            createdAt,
          };
          return tx.quizServing.upsert({
            where,
            create: { childId: child.id, quizId: quiz.quizId, ...data },
            update: data,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
    );
  }

  return serving.questionIds.flatMap((id) => byId.get(id) ?? []);
}

/** First-attempt accuracy (`isCorrect`) over the child's last answers in the subject — the fact reports and badges read too (D4). */
export async function readRecentSubjectAccuracy(
  childId: string,
  subjectId: string,
): Promise<{ accuracy: number; responses: number }> {
  const recent = await prisma.quizResponse.findMany({
    where: {
      childId,
      question: { quiz: { lesson: { topic: { subjectId } } } },
    },
    orderBy: { answeredAt: "desc" },
    take: MIX_RECENT_RESPONSES,
    select: { isCorrect: true },
  });
  const correct = recent.filter((response) => response.isCorrect).length;
  return {
    accuracy: recent.length === 0 ? 0 : correct / recent.length,
    responses: recent.length,
  };
}

/** The serving a submission is scored against, or `null` when the quiz was opened before spec 48 or by an old client. */
export function findQuizServing(
  childId: string,
  quizId: string,
): Promise<QuizServing | null> {
  return prisma.quizServing.findUnique({
    where: { childId_quizId: { childId, quizId } },
  });
}
