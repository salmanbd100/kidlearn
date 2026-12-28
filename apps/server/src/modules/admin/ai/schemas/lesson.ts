import type { GradeLevel } from "@kidlearn/db";
import {
  type Locale,
  QUIZ_POOL_BOUNDS,
  QuizQuestionSchema,
} from "@kidlearn/types";
import { z } from "zod";
import type { PlannedQuestion } from "../generate-questions.js";
import {
  buildExplainerGenerationSchema,
  type GeneratedExplainer,
} from "./explainer.js";
import { localized } from "./localized.js";
import { buildQuestionPoolSchema } from "./quiz.js";

export const LEARNING_OBJECTIVE_BOUNDS = { min: 2, max: 4 } as const;

// Shares the 200-char `LessonTranslation.title` cap with the admin body.
const TITLE_MAX = 200;

function bodyShape(languages: readonly Locale[]) {
  return {
    title: localized(
      languages,
      "The child-facing lesson name, two to five words, written for the language it is in rather than translated from English.",
      TITLE_MAX,
    ),
    learningObjectives: z
      .array(z.string().min(1))
      .min(LEARNING_OBJECTIVE_BOUNDS.min)
      .max(LEARNING_OBJECTIVE_BOUNDS.max)
      .describe(
        "Short internal objectives in English. Never shown to a child.",
      ),
    introScript: localized(
      languages,
      "Two to three spoken sentences in which the mascot greets the child and says what they will learn.",
    ),
  };
}

// Everything but the questions: one model call; questions are asked one call each (see `generate-questions.ts`).
export function buildLessonBodyOutputSchema(
  languages: readonly Locale[],
): z.ZodType<LessonBodyOutput, z.ZodTypeDef, unknown> {
  return z.object(bodyShape(languages)).strict();
}

/** The assembled in-app lesson; `runGenerationJob` validates against it, it is never sent to a model. */
export function buildLessonGenerationOutputSchema({
  languages,
  grade,
  plan,
}: {
  languages: readonly Locale[];
  grade: GradeLevel;
  plan: readonly PlannedQuestion[];
}): z.ZodType<LessonGenerationOutput, z.ZodTypeDef, unknown> {
  return z
    .object({
      ...bodyShape(languages),
      explainer: buildExplainerGenerationSchema(grade),
      quizQuestions: buildQuestionPoolSchema(plan),
    })
    .strict();
}

/** What `submit_lesson_draft` accepts until spec 46's second phase adds cards and the pool to the MCP door. */
export function buildSubmittedLessonSchema(
  languages: readonly Locale[],
): z.ZodType<SubmittedLesson, z.ZodTypeDef, unknown> {
  return z
    .object({
      ...bodyShape(languages),
      quizQuestions: z
        .array(QuizQuestionSchema)
        .min(QUIZ_POOL_BOUNDS.min)
        .max(QUIZ_POOL_BOUNDS.max),
    })
    .strict();
}

export interface LessonBodyOutput {
  title: Partial<Record<Locale, string>>;
  learningObjectives: string[];
  introScript: Partial<Record<Locale, string>>;
}

export interface SubmittedLesson extends LessonBodyOutput {
  quizQuestions: z.infer<typeof QuizQuestionSchema>[];
}

export interface LessonGenerationOutput extends SubmittedLesson {
  explainer: GeneratedExplainer;
}
