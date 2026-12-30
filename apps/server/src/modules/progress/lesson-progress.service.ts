import { isDeepStrictEqual } from "node:util";
import type { ChildProfile, LessonProgress, SessionEvent } from "@kidlearn/db";
import { Prisma } from "@kidlearn/db";
import {
  evaluateAnswer,
  LESSON_STEPS,
  type LessonStep,
  type LessonStepReport,
  type QuizResponsesSubmit,
  type QuizScoreResponse,
  readQuizQuestion,
  type SessionEventReport,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import { ApiError } from "../../shared/errors/errors.js";
import {
  publishedRelation,
  visibleLessonWhere,
} from "../../shared/utils/published-for-child.js";
import { withSerializationRetry } from "../../shared/utils/serializable-retry.js";
import { findQuizServing } from "../content/quiz-serving.service.js";
import {
  type CompletionRewards,
  type GrantSource,
  grantLessonCompletion,
} from "../rewards/reward.service.js";
import {
  assertWithinClientEventBudget,
  recordServerObservedBeat,
} from "./session-event.service.js";

/** Position in the ordered flow. `-1` for a value outside it, which cannot occur. */
function stepIndex(step: LessonStep): number {
  return LESSON_STEPS.indexOf(step);
}

function laterStep(a: LessonStep, b: LessonStep): LessonStep {
  return stepIndex(a) >= stepIndex(b) ? a : b;
}

/**
 * How far one report may move `currentStep`. `next` is the player's own pace — one step past the last finished, so a client cannot
 * post `activity` into a fresh row and be paid for a lesson it never played. `completion` is `completeLesson`'s report, which may
 * cross the quiz: that report is sent as the reward step mounts and may have been dropped.
 */
type StepAdvance = "next" | "completion";

function assertReachable(
  existing: LessonStep | null,
  reported: LessonStep,
  advance: StepAdvance,
): void {
  if (advance === "completion") return;
  // A re-post of a passed step is a retry or a replay and stays a no-op, so only a forward jump is refused.
  const furthest = existing === null ? 0 : stepIndex(existing) + 1;
  if (stepIndex(reported) > furthest) {
    throw ApiError.conflict("Lesson steps must be reported in order", {
      code: "STEP_OUT_OF_ORDER",
      currentStep: existing,
    });
  }
}

export async function requireVisibleLessonId(
  child: ChildProfile,
  lessonId: string,
): Promise<string> {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, ...visibleLessonWhere(child) },
    select: { id: true },
  });
  if (!lesson) {
    throw ApiError.notFound("Lesson not found");
  }
  return lesson.id;
}

export async function getLessonProgress(
  child: ChildProfile,
  lessonId: string,
): Promise<LessonProgress | null> {
  await requireVisibleLessonId(child, lessonId);

  return prisma.lessonProgress.findUnique({
    where: { childId_lessonId: { childId: child.id, lessonId } },
  });
}

export async function reportLessonStep(
  child: ChildProfile,
  lessonId: string,
  report: LessonStepReport,
): Promise<LessonProgress> {
  const visibleLessonId = await requireVisibleLessonId(child, lessonId);

  await recordServerObservedBeat(child.id, "lesson_step");

  return withSerializationRetry(() =>
    prisma.$transaction(
      (tx) => writeLessonStep(tx, child.id, visibleLessonId, report, "next"),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
}

async function writeLessonStep(
  tx: Prisma.TransactionClient,
  childId: string,
  lessonId: string,
  report: LessonStepReport,
  advance: StepAdvance,
  writtenAt: Date = new Date(),
): Promise<LessonProgress> {
  const existing = await tx.lessonProgress.findUnique({
    where: { childId_lessonId: { childId, lessonId } },
  });

  assertReachable(existing?.currentStep ?? null, report.step, advance);

  // A finished run re-posting `intro` is a replay starting over, so the row follows it back and
  // `isCompletionPaid` can tell a replay played through from a completion merely re-posted.
  const isReplayStart =
    advance === "next" &&
    existing !== null &&
    isFinishedRun(existing) &&
    report.step === LESSON_STEPS[0];

  const currentStep =
    existing === null || isReplayStart
      ? report.step
      : laterStep(existing.currentStep, report.step);

  // Already-set completion is never rewritten.
  const completedAt =
    existing?.completedAt ?? (report.completed ? writtenAt : null);

  if (existing === null) {
    return tx.lessonProgress.create({
      data: { childId, lessonId, currentStep, completedAt },
    });
  }

  return tx.lessonProgress.update({
    where: { id: existing.id },
    data: { currentStep, completedAt, updatedAt: writtenAt },
  });
}

export async function completeLesson(
  child: ChildProfile,
  lessonId: string,
): Promise<CompletionRewards> {
  const visibleLessonId = await requireVisibleLessonId(child, lessonId);
  // Checked again inside the transaction; here so a refused or repeated completion leaves no beat behind.
  if (!(await isCompletionPaid(prisma, child.id, visibleLessonId))) {
    await recordServerObservedBeat(child.id, "lesson_complete");
  }

  // One transaction with the grants: a completion recorded without them would leave the child unpaid.
  return grantLessonCompletion(
    child,
    visibleLessonId,
    async (tx, grantedAt) => {
      if (await isCompletionPaid(tx, child.id, visibleLessonId)) return false;
      await writeLessonStep(
        tx,
        child.id,
        visibleLessonId,
        { step: "reward", completed: true },
        "completion",
        grantedAt,
      );
      return true;
    },
  );
}

/** The last step a completion requires; not `quiz`, whose report is sent as the reward step mounts, and a dropped request should not cost the child the celebration. */
const STEP_BEFORE_COMPLETION: LessonStep = "activity";

/** Only a replay from `intro` moves such a row on. */
function isFinishedRun(
  progress: Pick<LessonProgress, "currentStep" | "completedAt">,
): boolean {
  return progress.currentStep === "reward" && progress.completedAt !== null;
}

/**
 * Completion pays stars, coins, the day's coins and the streak, so it is refused unless this run reached the activity. `true` for a finished
 * run that has not been replayed since: paying it again would hand out the daily grant every day, so a repeat is only told what it was given.
 */
async function isCompletionPaid(
  db: Prisma.TransactionClient,
  childId: string,
  lessonId: string,
): Promise<boolean> {
  const progress = await db.lessonProgress.findUnique({
    where: { childId_lessonId: { childId, lessonId } },
    select: { currentStep: true, completedAt: true },
  });

  if (
    progress === null ||
    stepIndex(progress.currentStep) < stepIndex(STEP_BEFORE_COMPLETION)
  ) {
    throw ApiError.conflict("Lesson has not been played through", {
      code: "LESSON_NOT_PLAYED",
    });
  }

  // A step report can finish a run without paying it; that one is still owed.
  return isFinishedRun(progress) && isLessonPaid(db, childId, lessonId);
}

async function isLessonPaid(
  db: Prisma.TransactionClient,
  childId: string,
  lessonId: string,
): Promise<boolean> {
  const paid = await db.rewardLedger.findFirst({
    where: {
      childId,
      sourceType: "lesson_completion" satisfies GrantSource,
      sourceId: lessonId,
    },
    select: { id: true },
  });
  return paid !== null;
}

export async function recordSessionEvent(
  child: ChildProfile,
  event: SessionEventReport,
): Promise<SessionEvent> {
  const lessonId = await requireVisibleLessonId(child, event.lessonId);
  await assertWithinClientEventBudget(child.id);

  const payload: Prisma.InputJsonObject = {
    lessonId,
    ...(event.step === undefined ? {} : { step: event.step }),
    ...(event.fallback === undefined ? {} : { fallback: event.fallback }),
  };

  return prisma.sessionEvent.create({
    data: { childId: child.id, type: event.type, payload },
  });
}

export async function recordQuizResponses(
  child: ChildProfile,
  quizId: string,
  submit: QuizResponsesSubmit,
  log: QuizLogger,
): Promise<QuizScoreResponse> {
  const lesson = await prisma.lesson.findFirst({
    where: {
      quizId,
      ...visibleLessonWhere(child),
      quiz: publishedRelation,
    },
    select: {
      id: true,
      quiz: {
        select: { questions: { select: { id: true, definition: true } } },
      },
    },
  });
  // `quiz` is nullable on the row though the filter cannot match without one; the narrowing is the compiler's, not a second guard.
  if (lesson === null || lesson.quiz === null) {
    throw ApiError.notFound("Quiz not found");
  }

  await assertWithinQuizResponseBudget(child.id);

  const questions = new Map(
    lesson.quiz.questions.map((question) => [question.id, question]),
  );
  const foreign = submit.responses.find(
    (response) => !questions.has(response.questionId),
  );
  if (foreign !== undefined) {
    throw new ApiError(
      400,
      "VALIDATION_FAILED",
      `questionId ${foreign.questionId} does not belong to quiz ${quizId}`,
    );
  }

  // Scored over what this child was served (spec 48 D3).
  const serving = await findQuizServing(child.id, quizId);
  if (serving !== null) {
    const served = new Set(serving.questionIds);
    const unserved = submit.responses.find(
      (response) => !served.has(response.questionId),
    );
    if (unserved !== undefined) {
      throw new ApiError(
        400,
        "VALIDATION_FAILED",
        `questionId ${unserved.questionId} was not served in this quiz`,
      );
    }
  }

  const graded = submit.responses.map((response) => ({
    ...response,
    // `questions.has` was just checked for every response; this is a lost narrowing, not an unchecked claim.
    ...gradeResponse(
      questions.get(response.questionId)?.definition,
      response,
      log,
    ),
  }));

  const correctCount = graded.filter((response) => response.isCorrect).length;
  const scoreOver = (totalQuestions: number): QuizScoreResponse => ({
    lessonId: lesson.id,
    score: Math.round((100 * correctCount) / totalQuestions),
    correctCount,
    totalQuestions,
  });
  const result = scoreOver(
    serving?.questionIds.length ?? lesson.quiz.questions.length,
  );

  const isStored = await withSerializationRetry(() =>
    recordQuizResponsesOnce(child.id, lesson.id, quizId, graded, result.score),
  );

  if (serving !== null) return result;
  // The first copy consumed the serving, so what was submitted is the nearest record of what was served.
  if (!isStored) return scoreOver(graded.length);

  // A quiz opened before spec 48 shipped or by an old client.
  log.warn(
    { childId: child.id, quizId },
    "quiz submitted without a serving — scoring over the whole quiz",
  );
  return result;
}

/**
 * Responses one child may store per rolling minute. A served quiz holds at most eight and takes a child well over a minute, so only a scripted
 * client reaches it. Soft, as `CLIENT_EVENTS_PER_MINUTE` is: the count is not taken under a lock.
 */
export const QUIZ_RESPONSES_PER_MINUTE = 30;

const QUIZ_RESPONSE_WINDOW_MS = 60_000;

async function assertWithinQuizResponseBudget(childId: string): Promise<void> {
  const recent = await prisma.quizResponse.count({
    where: {
      childId,
      answeredAt: { gte: new Date(Date.now() - QUIZ_RESPONSE_WINDOW_MS) },
    },
  });
  if (recent >= QUIZ_RESPONSES_PER_MINUTE) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      "Too many quiz answers for this child — try again in a minute",
    );
  }
}

/** Structural subset of `pino`'s logger so the service stays callable without HTTP; mirrors `ContentLogger`. */
export type QuizLogger = {
  error: (context: Record<string, unknown>, message: string) => void;
  warn: (context: Record<string, unknown>, message: string) => void;
};

type GradedResponse = QuizResponsesSubmit["responses"][number] & {
  isCorrect: boolean;
};

/**
 * The server's verdict on one answer (FR-QUIZ-08, `backend.md §8`). `isCorrect` means right first time (`attempts === 1`), not right
 * eventually: a quiz has no fail state, so "ever correct" would be constant `true`, and rewards, badges and the report read the distinction.
 * A definition that no longer parses grades as incorrect and is logged, so a content bug never pays out.
 * `hintsUsed` is clamped to the hints the question has, so the row never claims a hint that does not exist.
 */
function gradeResponse(
  definition: Prisma.JsonValue | undefined,
  response: QuizResponsesSubmit["responses"][number],
  log: QuizLogger,
): Pick<GradedResponse, "isCorrect" | "hintsUsed"> {
  const parsed = readQuizQuestion(definition);
  if (!parsed.success) {
    log.error(
      { questionId: response.questionId, issues: parsed.error.issues },
      "corrupt published quiz question definition — grading the answer as incorrect",
    );
    return { isCorrect: false, hintsUsed: 0 };
  }

  return {
    isCorrect:
      response.attempts === 1 && evaluateAnswer(parsed.data, response.answer),
    hintsUsed: Math.min(response.hintsUsed, parsed.data.hints?.length ?? 0),
  };
}

/**
 * Whether the newest stored submission is this very one, sent again because its reply was lost. Asked only when there was no serving
 * to consume: reopening the lesson writes a new one, so equal answers with a serving behind them are a genuine replay.
 */
async function isRepeatedSubmission(
  tx: Prisma.TransactionClient,
  childId: string,
  quizId: string,
  graded: readonly GradedResponse[],
): Promise<boolean> {
  const stored = await tx.quizResponse.findMany({
    where: { childId, question: { quizId } },
    orderBy: { answeredAt: "desc" },
    // One more than was sent, so a longer submission does not pass for this one.
    take: graded.length + 1,
    select: {
      questionId: true,
      answer: true,
      attempts: true,
      hintsUsed: true,
      answeredAt: true,
    },
  });
  const submittedAt = stored[0]?.answeredAt.getTime();
  const newest = stored.filter(
    (row) => row.answeredAt.getTime() === submittedAt,
  );

  return (
    newest.length === graded.length &&
    graded.every((response) =>
      newest.some(
        (row) =>
          row.questionId === response.questionId &&
          row.attempts === response.attempts &&
          row.hintsUsed === response.hintsUsed &&
          isDeepStrictEqual(row.answer, response.answer),
      ),
    )
  );
}

/** `false` when this submission was already stored, and nothing was written. */
function recordQuizResponsesOnce(
  childId: string,
  lessonId: string,
  quizId: string,
  graded: readonly GradedResponse[],
  score: number,
): Promise<boolean> {
  // One stamp per submission: the reward reads the newest one as a set (`readQuizOutcome`).
  const answeredAt = new Date();
  return prisma.$transaction(
    async (tx) => {
      // Consumed with the responses it scored, so a replay is served a fresh mix.
      const consumed = await tx.quizServing.deleteMany({
        where: { childId, quizId },
      });
      if (
        consumed.count === 0 &&
        (await isRepeatedSubmission(tx, childId, quizId, graded))
      ) {
        return false;
      }

      await tx.quizResponse.createMany({
        data: graded.map((response) => ({
          childId,
          questionId: response.questionId,
          // Zod gives a string or `{ pairs }`, both valid JSON, but `InputJsonValue` is a recursive type
          // Prisma cannot infer a union into; asserted here.
          answer: response.answer as Prisma.InputJsonValue,
          // `gradeResponse`'s verdict, never the request's.
          isCorrect: response.isCorrect,
          attempts: response.attempts,
          hintsUsed: response.hintsUsed,
          answeredAt,
        })),
      });

      const existing = await tx.lessonProgress.findUnique({
        where: { childId_lessonId: { childId, lessonId } },
      });

      if (existing === null) {
        await tx.lessonProgress.create({ data: { childId, lessonId, score } });
        return true;
      }

      // A replay keeps the best: lowering it would let a more tired run erase the first, and a parent's report reads this row.
      if (score > (existing.score ?? -1)) {
        await tx.lessonProgress.update({
          where: { id: existing.id },
          data: { score },
        });
      }
      return true;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
