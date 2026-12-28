import type { GradeLevel, Prisma } from "@kidlearn/db";
import {
  type Locale,
  lowestGrade,
  QUIZ_POOL_BOUNDS,
  QUIZ_POOL_BY_CLASS,
  safeParseQuizQuestion,
} from "@kidlearn/types";
import { prisma } from "../../../../config/prisma.js";
import { ApiError } from "../../../../shared/errors/errors.js";
import {
  generateQuestions,
  newQuestionProgress,
  type PlannedQuestion,
  planQuestionPool,
} from "../generate-questions.js";
import { buildLessonContext } from "../lesson-context.js";
import { withPlaceholderAssets } from "../placeholder-assets.js";
import {
  KIDLEARN_SYSTEM_PROMPT,
  SYSTEM_PROMPT_VERSION,
} from "../prompts/lesson.js";
import { buildQuizUserPrompt, QUIZ_PROMPT_VERSION } from "../prompts/quiz.js";
import { runGenerationJob } from "../run-generation-job.js";
import {
  buildQuizPoolOutputSchema,
  type QuizGenerationOutput,
} from "../schemas/quiz.js";
import type { GenerationContext } from "../types.js";

const PUBLISHED_QUIZ_MESSAGE =
  "Unpublish the lesson's quiz before generating questions — a quiz question has no status of its own, so a new one would be live immediately";

export interface GenerateQuizInput {
  lessonId: string;
  count?: number;
  languages: Locale[];
}

export interface GenerateQuizResult {
  jobId: string;
  status: "awaiting_review" | "failed";
}

export interface PreparedQuiz {
  lessonId: string;
  lessonTitle: string;
  gradeLevels: GradeLevel[];
  existingQuizId?: string;
  count: number;
  lessonContext: string;
  jobInput: Prisma.JsonObject;
}

export async function prepareQuiz(
  input: GenerateQuizInput,
): Promise<PreparedQuiz> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: input.lessonId },
    select: {
      id: true,
      title: true,
      gradeLevels: true,
      aiJobId: true,
      explainer: true,
      topic: { select: { name: true, subject: { select: { name: true } } } },
      quiz: {
        select: {
          id: true,
          status: true,
          _count: { select: { questions: true } },
        },
      },
      translations: {
        select: { language: true, title: true, introScript: true },
      },
    },
  });
  if (!lesson) throw ApiError.notFound("No such lesson");

  if (lesson.quiz?.status === "published") {
    throw quizPublishedConflict();
  }

  const existing = lesson.quiz?._count.questions ?? 0;
  const room = QUIZ_POOL_BOUNDS.max - existing;
  const count =
    input.count ??
    Math.min(
      QUIZ_POOL_BY_CLASS[lowestGrade(lesson.gradeLevels, "CLASS_1")],
      // Never below what one submission may hold: less room than that is refused as full.
      Math.max(room, QUIZ_POOL_BOUNDS.min),
    );
  if (count > room) throw quizPoolFullConflict(existing, count);
  const lessonContext = await buildLessonContext(lesson);

  return {
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    gradeLevels: lesson.gradeLevels,
    ...(lesson.quiz === null ? {} : { existingQuizId: lesson.quiz.id }),
    count,
    lessonContext,
    jobInput: {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      gradeLevels: lesson.gradeLevels,
      subjectName: lesson.topic.subject.name,
      topicName: lesson.topic.name,
      quizId: lesson.quiz?.id ?? null,
      count,
      languages: input.languages,
      lessonContext,
    },
  };
}

export function quizPublishedConflict(
  details: Record<string, unknown> = {},
): ApiError {
  return ApiError.conflict(PUBLISHED_QUIZ_MESSAGE, {
    code: "QUIZ_PUBLISHED",
    ...details,
  });
}

function quizPoolFullConflict(existing: number, adding: number): ApiError {
  return ApiError.conflict(
    `This lesson's quiz already holds ${existing} questions and a quiz holds at most ${QUIZ_POOL_BOUNDS.max}, so ${adding} more do not fit. Delete some in the quiz editor first.`,
    { code: "QUIZ_POOL_FULL", existing, max: QUIZ_POOL_BOUNDS.max },
  );
}

/** Thrown inside the write transaction; each caller maps it, because an in-app job has already been billed and an MCP one has not. */
export class QuizPublishedDuringWriteError extends Error {
  constructor() {
    super(
      "The lesson's quiz was published while the questions were being written, so nothing was added.",
    );
    this.name = "QuizPublishedDuringWriteError";
  }
}

export async function generateQuiz(
  input: GenerateQuizInput,
  context: GenerationContext = {},
): Promise<GenerateQuizResult> {
  const prepared = await prepareQuiz(input);
  const { count } = prepared;

  const plan = planQuestionPool(
    lowestGrade(prepared.gradeLevels, "CLASS_1"),
    count,
  );
  const schema = buildQuizPoolOutputSchema(plan);
  const progress = newQuestionProgress();
  const buildPrompt = (slot: PlannedQuestion, position: number) =>
    buildQuizUserPrompt({
      lessonTitle: prepared.lessonTitle,
      gradeLevels: prepared.gradeLevels,
      lessonContext: prepared.lessonContext,
      languages: input.languages,
      ...slot,
      position,
      total: count,
    });

  // Set by persist when the re-read finds the quiz published. A flag, not a throw: runGenerationJob turns any
  // persist failure into a failed job, so the reason must be carried out of the closure.
  let publishedMidGeneration = false;

  const result = await runGenerationJob<QuizGenerationOutput>({
    type: "quiz",
    promptVersion: `${SYSTEM_PROMPT_VERSION}+${QUIZ_PROMPT_VERSION}`,
    ...(context.requestedById === undefined
      ? {}
      : { requestedById: context.requestedById }),
    input: {
      ...prepared.jobInput,
      systemPrompt: KIDLEARN_SYSTEM_PROMPT,
      userPrompts: plan.map((slot, index) => buildPrompt(slot, index + 1)),
    },
    schema,
    // One call per question; the retry asks again only for the ones that failed, each with its own errors.
    generate: async (_retryFeedback, scope) => {
      const quiz = await generateQuestions({
        system: KIDLEARN_SYSTEM_PROMPT,
        plan,
        buildPrompt,
        promptVersion: QUIZ_PROMPT_VERSION,
        progress,
        scope,
      });
      return {
        raw: { questions: quiz.questions },
        usage: quiz.usage,
        stopReason: quiz.stopReason,
        ...(quiz.refusal === undefined ? {} : { refusal: quiz.refusal }),
      };
    },
    persist: async (parsed, jobId, tx) => {
      try {
        return await persistQuiz({ prepared, parsed, jobId, tx });
      } catch (error) {
        if (error instanceof QuizPublishedDuringWriteError) {
          publishedMidGeneration = true;
        }
        throw error;
      }
    },
  });

  if (publishedMidGeneration) {
    throw quizPublishedConflict({ jobId: result.jobId });
  }

  return result;
}

export async function persistQuiz({
  prepared,
  parsed,
  jobId,
  tx,
}: {
  prepared: Pick<PreparedQuiz, "lessonId" | "lessonTitle">;
  parsed: QuizGenerationOutput;
  jobId: string;
  tx: Prisma.TransactionClient;
}): Promise<Prisma.JsonObject> {
  // The lesson's quiz as of this transaction, not the pre-flight read: another writer (an in-app job mid-generation,
  // a second MCP submission) may have created or published it since, and a stale "no quiz" would orphan one.
  const lesson = await tx.lesson.findUnique({
    where: { id: prepared.lessonId },
    select: {
      quiz: {
        select: {
          id: true,
          status: true,
          _count: { select: { questions: true } },
        },
      },
    },
  });
  if (!lesson) throw ApiError.notFound("No such lesson");
  if (lesson.quiz?.status === "published") {
    throw new QuizPublishedDuringWriteError();
  }
  const existing = lesson.quiz?._count.questions ?? 0;
  if (existing + parsed.questions.length > QUIZ_POOL_BOUNDS.max) {
    throw quizPoolFullConflict(existing, parsed.questions.length);
  }

  return persistQuestions({
    parsed,
    jobId,
    tx,
    lessonId: prepared.lessonId,
    lessonTitle: prepared.lessonTitle,
    ...(lesson.quiz === null ? {} : { existingQuizId: lesson.quiz.id }),
  });
}

async function persistQuestions({
  parsed,
  jobId,
  tx,
  lessonId,
  lessonTitle,
  existingQuizId,
}: {
  parsed: QuizGenerationOutput;
  jobId: string;
  tx: Prisma.TransactionClient;
  lessonId: string;
  lessonTitle: string;
  existingQuizId?: string;
}): Promise<Prisma.JsonObject> {
  // A lesson without a quiz gets one, wired in the same transaction; it is a draft like everything else here.
  const quizId =
    existingQuizId ??
    (
      await tx.quiz.create({
        data: {
          title: lessonTitle,
          aiJobId: jobId,
          lesson: { connect: { id: lessonId } },
        },
        select: { id: true },
      })
    ).id;

  // Appended, not numbered from one: @@unique([quizId, sortOrder]) would refuse a collision with hand-written questions.
  const last = await tx.quizQuestion.findFirst({
    where: { quizId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  let sortOrder = last?.sortOrder ?? 0;

  const questionIds: string[] = [];
  for (const [index, question] of parsed.questions.entries()) {
    const definition = withPlaceholderAssets(question);

    const checked = safeParseQuizQuestion(definition);
    if (!checked.success) {
      throw new Error(
        `Quiz question ${index + 1} did not survive placeholder rewriting: ${checked.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ")}`,
      );
    }

    sortOrder += 1;
    const row = await tx.quizQuestion.create({
      data: {
        quizId,
        format: checked.data.type,
        definition: checked.data,
        schemaVersion: checked.data.schemaVersion,
        sortOrder,
        aiJobId: jobId,
      },
      select: { id: true },
    });
    questionIds.push(row.id);
  }

  return { quizId, questionIds, lessonId };
}
