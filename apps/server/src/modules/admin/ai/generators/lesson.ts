import type { GradeLevel, Prisma } from "@kidlearn/db";
import {
  ExplainerSchema,
  type Locale,
  safeParseQuizQuestion,
} from "@kidlearn/types";
import { z } from "zod";
import { prisma } from "../../../../config/prisma.js";
import { ApiError } from "../../../../shared/errors/errors.js";
import { slugify } from "../../../../shared/utils/slug.js";
import {
  generateQuestions,
  newQuestionProgress,
  type PlannedQuestion,
  planQuestionPool,
} from "../generate-questions.js";
import { describeCards } from "../lesson-context.js";
import { withPlaceholderAssets } from "../placeholder-assets.js";
import {
  buildExplainerUserPrompt,
  EXPLAINER_PROMPT_VERSION,
} from "../prompts/explainer.js";
import {
  buildLessonUserPrompt,
  KIDLEARN_SYSTEM_PROMPT,
  LESSON_PROMPT_VERSION,
  SYSTEM_PROMPT_VERSION,
} from "../prompts/lesson.js";
import {
  buildLessonQuestionUserPrompt,
  QUIZ_PROMPT_VERSION,
} from "../prompts/quiz.js";
import { router } from "../providers/router.js";
import { runGenerationJob } from "../run-generation-job.js";
import {
  buildExplainerGenerationSchema,
  type GeneratedExplainer,
  stripIllustrationPrompts,
} from "../schemas/explainer.js";
import {
  buildLessonBodyOutputSchema,
  buildLessonGenerationOutputSchema,
  type LessonGenerationOutput,
  type SubmittedLesson,
} from "../schemas/lesson.js";
import type {
  GenerationContext,
  StructuredGeneration,
  TokenUsage,
} from "../types.js";

export interface GenerateLessonInput {
  gradeLevel: GradeLevel;
  subjectId: string;
  topicId: string;
  lessonFocus: string;
  languages: Locale[];
  worldId?: string;
}

export interface GenerateLessonResult {
  jobId: string;
  status: "awaiting_review" | "failed";
}

export interface PreparedLesson {
  topicId: string;
  topicName: string;
  subjectName: string;
  worldId: string;
  /** The job's `input` before any prompt is added: what both sources record. */
  jobInput: Prisma.JsonObject;
}

/** Lookups and conflicts shared by the in-app and MCP paths; nothing here calls a model. */
export async function prepareLesson(
  input: GenerateLessonInput,
): Promise<PreparedLesson> {
  const topic = await prisma.topic.findUnique({
    where: { id: input.topicId },
    select: {
      id: true,
      name: true,
      subjectId: true,
      subject: { select: { name: true } },
    },
  });
  if (!topic) throw ApiError.notFound("No such topic");
  if (topic.subjectId !== input.subjectId) {
    throw ApiError.conflict("That topic does not belong to that subject");
  }

  const worldId = await resolveWorldId(input);

  return {
    topicId: topic.id,
    topicName: topic.name,
    subjectName: topic.subject.name,
    worldId,
    jobInput: {
      gradeLevel: input.gradeLevel,
      subjectId: input.subjectId,
      subjectName: topic.subject.name,
      topicId: input.topicId,
      topicName: topic.name,
      worldId,
      lessonFocus: input.lessonFocus,
      languages: input.languages,
    },
  };
}

export async function generateLesson(
  input: GenerateLessonInput,
  context: GenerationContext = {},
): Promise<GenerateLessonResult> {
  const prepared = await prepareLesson(input);

  const plan = planQuestionPool(input.gradeLevel);
  const schema = buildLessonGenerationOutputSchema({
    languages: input.languages,
    grade: input.gradeLevel,
    plan,
  });
  const explainerSchema = buildExplainerGenerationSchema(input.gradeLevel);
  const bodySchema = buildLessonBodyOutputSchema(input.languages);
  const promptInput = {
    gradeLevel: input.gradeLevel,
    subjectName: prepared.subjectName,
    topicName: prepared.topicName,
    lessonFocus: input.lessonFocus,
    languages: input.languages,
  };
  const userPrompt = buildLessonUserPrompt(promptInput);
  const questionPrompt = (
    slot: PlannedQuestion,
    position: number,
    cardText: string,
  ) =>
    buildLessonQuestionUserPrompt({
      ...promptInput,
      ...slot,
      position,
      total: plan.length,
      cardText,
    });

  // What attempt one got right, so attempt two pays only for what failed. Each step is written from the one before it,
  // so asking for a step again discards everything after it.
  let keptBody: unknown;
  let keptExplainer: unknown;
  let questionProgress = newQuestionProgress();

  return runGenerationJob<LessonGenerationOutput>({
    type: "lesson",
    promptVersion: [
      SYSTEM_PROMPT_VERSION,
      LESSON_PROMPT_VERSION,
      EXPLAINER_PROMPT_VERSION,
      QUIZ_PROMPT_VERSION,
    ].join("+"),
    ...(context.requestedById === undefined
      ? {}
      : { requestedById: context.requestedById }),
    // Params and resolved prompt: the prompt builder will have changed by the time a reviewer reads this.
    input: {
      ...prepared.jobInput,
      systemPrompt: KIDLEARN_SYSTEM_PROMPT,
      userPrompt,
      // The explainer and question prompts quote the text written before them, so each attempt records its own.
      questionPlan: plan.map(({ format, difficulty }) => ({
        format,
        difficulty,
      })),
    },
    schema,
    generate: async (retryFeedback, scope) => {
      const feedback =
        retryFeedback === undefined ? {} : { feedback: retryFeedback };
      const prompts: Record<string, string> = {};
      let usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };

      let body = keptBody;
      if (body === undefined) {
        const answer = await router.text(
          "lesson",
          {
            system: KIDLEARN_SYSTEM_PROMPT,
            user: userPrompt,
            schema: bodySchema,
            ...feedback,
          },
          { scope, promptVersion: LESSON_PROMPT_VERSION },
        );
        // A short body means the cards would be written for objectives that do not exist.
        if (isUnfinished(answer)) return answer;
        usage = addUsage(usage, answer.usage);
        body = answer.raw;
        if (bodySchema.safeParse(body).success) keptBody = body;
        keptExplainer = undefined;
      }

      let explainer = keptExplainer;
      if (explainer === undefined) {
        prompts.explainer = buildExplainerUserPrompt({
          ...promptInput,
          learningObjectives: readObjectives(body),
        });
        const answer = await router.text(
          "explainer",
          {
            system: KIDLEARN_SYSTEM_PROMPT,
            user: prompts.explainer,
            schema: explainerSchema,
            ...feedback,
          },
          { scope, promptVersion: EXPLAINER_PROMPT_VERSION },
        );
        usage = addUsage(usage, answer.usage);
        if (isUnfinished(answer)) return { ...answer, usage, prompts };
        explainer = answer.raw;
        if (explainerSchema.safeParse(explainer).success) {
          keptExplainer = explainer;
        }
        questionProgress = newQuestionProgress();
      }

      const cardText = describeCards(explainer);
      const quiz = await generateQuestions({
        system: KIDLEARN_SYSTEM_PROMPT,
        plan,
        buildPrompt: (slot, position) =>
          questionPrompt(slot, position, cardText),
        promptVersion: QUIZ_PROMPT_VERSION,
        progress: questionProgress,
        scope,
      });

      return {
        raw: assemble(body, explainer, quiz.questions),
        prompts: { ...prompts, ...quiz.prompts },
        usage: addUsage(usage, quiz.usage),
        stopReason: quiz.stopReason,
        ...(quiz.refusal === undefined ? {} : { refusal: quiz.refusal }),
      };
    },
    persist: (parsed, jobId, tx) =>
      persistLesson({
        input,
        parsed,
        jobId,
        tx,
        topicId: prepared.topicId,
        worldId: prepared.worldId,
      }),
  });
}

// A non-object body is left unwrapped so the reviewer sees what the model actually answered.
function assemble(
  body: unknown,
  explainer: unknown,
  quizQuestions: unknown[],
): unknown {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return body;
  }
  return { ...body, explainer, quizQuestions };
}

function isUnfinished({ stopReason }: StructuredGeneration): boolean {
  return stopReason === "refusal" || stopReason === "max_tokens";
}

function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
  };
}

// Read before validation: a malformed body still gets its cards asked for, and fails as a whole afterwards.
function readObjectives(body: unknown): string[] {
  const parsed = z
    .object({ learningObjectives: z.array(z.string()) })
    .safeParse(body);
  return parsed.success ? parsed.data.learningObjectives : [];
}

async function resolveWorldId(input: GenerateLessonInput): Promise<string> {
  if (input.worldId !== undefined) {
    const world = await prisma.world.findUnique({
      where: { id: input.worldId },
      select: { id: true },
    });
    if (!world) throw ApiError.notFound("No such world");
    return world.id;
  }

  const sibling = await prisma.lesson.findFirst({
    where: { topicId: input.topicId },
    orderBy: { sortOrder: "asc" },
    select: { worldId: true },
  });
  if (!sibling) {
    throw ApiError.conflict(
      "This topic has no lessons yet, so there is no world to inherit. Choose one.",
    );
  }
  return sibling.worldId;
}

export async function persistLesson({
  input,
  parsed,
  jobId,
  tx,
  topicId,
  worldId,
}: {
  input: GenerateLessonInput;
  /** `explainer` is absent for an MCP draft. */
  parsed: SubmittedLesson & { explainer?: GeneratedExplainer };
  jobId: string;
  tx: Prisma.TransactionClient;
  topicId: string;
  worldId: string;
}): Promise<Prisma.JsonObject> {
  // The focus line names the row and supplies the slug; the child reads parsed.title, per locale.
  const internalTitle = input.lessonFocus.trim();
  const slug = await uniqueSlug(tx, topicId, internalTitle);
  const sortOrder = await nextLessonSortOrder(tx, topicId);

  const quiz = await tx.quiz.create({
    data: { title: internalTitle, aiJobId: jobId },
    select: { id: true },
  });

  const questionIds: string[] = [];
  for (const [index, question] of parsed.quizQuestions.entries()) {
    const definition = withPlaceholderAssets(question);

    // Defence in depth: re-parsed against the shared union just before it becomes a JSONB row.
    const checked = safeParseQuizQuestion(definition);
    if (!checked.success) {
      throw new Error(
        `Quiz question ${index + 1} did not survive placeholder rewriting: ${checked.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; ")}`,
      );
    }

    const row = await tx.quizQuestion.create({
      data: {
        quizId: quiz.id,
        format: checked.data.type,
        definition: checked.data,
        schemaVersion: checked.data.schemaVersion,
        sortOrder: index + 1,
        aiJobId: jobId,
      },
      select: { id: true },
    });
    questionIds.push(row.id);
  }

  const explainer =
    parsed.explainer === undefined
      ? undefined
      : // The same two guards a question gets: no invented URL, and re-parsed just before it becomes JSONB.
        ExplainerSchema.parse(
          withPlaceholderAssets(stripIllustrationPrompts(parsed.explainer)),
        );

  const lesson = await tx.lesson.create({
    data: {
      ...(explainer === undefined ? {} : { explainer }),
      topicId,
      worldId,
      slug,
      title: internalTitle,
      sortOrder,
      gradeLevels: [input.gradeLevel],
      quizId: quiz.id,
      aiJobId: jobId,
      translations: {
        create: input.languages.map((language) => ({
          language,
          // The schema requires both keys per locale; these fall back only if that is loosened.
          title: parsed.title[language] ?? internalTitle,
          introScript: parsed.introScript[language] ?? "",
        })),
      },
    },
    select: { id: true },
  });

  return { lessonId: lesson.id, quizId: quiz.id, questionIds };
}

async function uniqueSlug(
  tx: Prisma.TransactionClient,
  topicId: string,
  title: string,
): Promise<string> {
  const base = slugify(title) || "lesson";

  for (let suffix = 0; suffix < 50; suffix += 1) {
    const candidate = suffix === 0 ? base : `${base}-${suffix + 1}`;
    const taken = await tx.lesson.findUnique({
      where: { topicId_slug: { topicId, slug: candidate } },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  throw new Error(`Could not find a free slug for "${title}" in this topic`);
}

async function nextLessonSortOrder(
  tx: Prisma.TransactionClient,
  topicId: string,
): Promise<number> {
  const last = await tx.lesson.findFirst({
    where: { topicId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return (last?.sortOrder ?? 0) + 1;
}
