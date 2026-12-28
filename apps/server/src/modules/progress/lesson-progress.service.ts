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

export function reportLessonStep(
  child: ChildProfile,
  lessonId: string,
  report: LessonStepReport,
): Promise<LessonProgress> {
  return writeLessonStep(child, lessonId, report, "next");
}

async function writeLessonStep(
  child: ChildProfile,
  lessonId: string,
  report: LessonStepReport,
  advance: StepAdvance,
): Promise<LessonProgress> {
  const visibleLessonId = await requireVisibleLessonId(child, lessonId);

  await recordServerObservedBeat(
    child.id,
    advance === "completion" ? "lesson_complete" : "lesson_step",
  );

  return withSerializationRetry(() =>
    reportLessonStepOnce(child.id, visibleLessonId, report, advance),
  );
}

function reportLessonStepOnce(
  childId: string,
  lessonId: string,
  report: LessonStepReport,
  advance: StepAdvance,
): Promise<LessonProgress> {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.lessonProgress.findUnique({
        where: { childId_lessonId: { childId, lessonId } },
      });

      assertReachable(existing?.currentStep ?? null, report.step, advance);

      // A finished run re-posting `intro` is a replay starting over, so the row follows it back and
      // `assertPlayedThrough` can tell a replay played through from a completion merely re-posted.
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
        existing?.completedAt ?? (report.completed ? new Date() : null);

      if (existing === null) {
        return tx.lessonProgress.create({
          data: { childId, lessonId, currentStep, completedAt },
        });
      }

      return tx.lessonProgress.update({
        where: { id: existing.id },
        data: { currentStep, completedAt },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function completeLesson(
  child: ChildProfile,
  lessonId: string,
): Promise<CompletionRewards> {
  await assertPlayedThrough(child, lessonId);

  const progress = await writeLessonStep(
    child,
    lessonId,
    { step: "reward", completed: true },
    "completion",
  );

  return grantLessonCompletion(child, progress.lessonId);
}

/** The last step a completion requires; not `quiz`, whose report is sent as the reward step mounts, and a dropped request should not cost the child the celebration. */
const STEP_BEFORE_COMPLETION: LessonStep = "activity";

/** A row a completion has already been paid against; only a replay from `intro` moves it on. */
function isFinishedRun(
  progress: Pick<LessonProgress, "currentStep" | "completedAt">,
): boolean {
  return progress.currentStep === "reward" && progress.completedAt !== null;
}

/**
 * Completion pays stars, coins, the day's coins and the streak, so it is refused unless this run reached the activity. A replay counts
 * once it has been played through again; re-posting the completion of a finished run would otherwise pay the daily grant every day.
 */
async function assertPlayedThrough(
  child: ChildProfile,
  lessonId: string,
): Promise<void> {
  const visibleLessonId = await requireVisibleLessonId(child, lessonId);
  const progress = await prisma.lessonProgress.findUnique({
    where: {
      childId_lessonId: { childId: child.id, lessonId: visibleLessonId },
    },
    select: { currentStep: true, completedAt: true },
  });

  const hasPlayedThrough =
    progress !== null &&
    !isFinishedRun(progress) &&
    stepIndex(progress.currentStep) >= stepIndex(STEP_BEFORE_COMPLETION);
  if (!hasPlayedThrough) {
    throw ApiError.conflict("Lesson has not been played through", {
      code: "LESSON_NOT_PLAYED",
    });
  }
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

  // Scored over what this child was served (spec 48 D3). No serving means a quiz opened before spec 48 shipped or
  // by an old client: score over the whole quiz as before, and say so.
  const serving = await findQuizServing(child.id, quizId);
  if (serving === null) {
    log.warn(
      { childId: child.id, quizId },
      "quiz submitted without a serving — scoring over the whole quiz",
    );
  } else {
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

  const totalQuestions =
    serving?.questionIds.length ?? lesson.quiz.questions.length;
  const correctCount = graded.filter((response) => response.isCorrect).length;
  const score = Math.round((100 * correctCount) / totalQuestions);

  await withSerializationRetry(() =>
    recordQuizResponsesOnce(child.id, lesson.id, quizId, graded, score),
  );

  return { lessonId: lesson.id, score, correctCount, totalQuestions };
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

function recordQuizResponsesOnce(
  childId: string,
  lessonId: string,
  quizId: string,
  graded: readonly GradedResponse[],
  score: number,
): Promise<void> {
  // One stamp per submission: the reward reads the newest one as a set (`readQuizOutcome`).
  const answeredAt = new Date();
  return prisma.$transaction(
    async (tx) => {
      // Consumed with the responses it scored, so a replay is served a fresh mix; `deleteMany` keeps a retry a no-op.
      await tx.quizServing.deleteMany({ where: { childId, quizId } });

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
        return;
      }

      // A replay keeps the best: lowering it would let a more tired run erase the first, and a parent's report reads this row.
      if (score > (existing.score ?? -1)) {
        await tx.lessonProgress.update({
          where: { id: existing.id },
          data: { score },
        });
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
