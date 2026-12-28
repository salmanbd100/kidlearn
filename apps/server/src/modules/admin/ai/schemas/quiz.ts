import {
  QUIZ_QUESTION_TYPES,
  type QuizQuestionDefinition,
  QuizQuestionSchema,
  quizGenerationQuestionSchema,
} from "@kidlearn/types";
import { z } from "zod";
import type { PlannedQuestion } from "../generate-questions.js";

// Three rather than all four formats: variety without forcing a format the topic does not suit (a sentence blank in a counting lesson).
export const MIN_DISTINCT_FORMATS = 3;

export function buildQuizGenerationOutputSchema(
  count: number,
): z.ZodType<QuizGenerationOutput, z.ZodTypeDef, unknown> {
  return z
    .object({
      questions: z
        .array(QuizQuestionSchema)
        .length(count)
        .describe(
          `Exactly ${count} questions, each answerable from what the lesson taught.`,
        ),
    })
    .strict()
    .superRefine((value, ctx) => {
      const formats = new Set(value.questions.map((one) => one.type));
      if (formats.size >= MIN_DISTINCT_FORMATS) return;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["questions"],
        message: `use at least ${MIN_DISTINCT_FORMATS} of the ${QUIZ_QUESTION_TYPES.length} question formats (${QUIZ_QUESTION_TYPES.join(", ")}) — this set uses ${[...formats].join(", ")}`,
      });
    });
}

/**
 * The in-app pool: each answer held to the slot it was asked for. Position by position, because a failure against
 * the four-format union reports only "Invalid input", which gives the retry nothing to correct.
 */
export function buildQuestionPoolSchema(
  plan: readonly PlannedQuestion[],
): z.ZodType<QuizQuestionDefinition[], z.ZodTypeDef, unknown> {
  return z
    .array(z.unknown())
    .length(plan.length)
    .transform((items, ctx) =>
      items.flatMap((item, index) => {
        const slot = plan[index];
        if (slot === undefined) return [];
        const parsed = quizGenerationQuestionSchema(
          slot.format,
          slot.difficulty,
        ).safeParse(item);
        if (parsed.success) return [parsed.data];
        for (const issue of parsed.error.issues) {
          ctx.addIssue({ ...issue, path: [index, ...issue.path] });
        }
        return [];
      }),
    );
}

export function buildQuizPoolOutputSchema(
  plan: readonly PlannedQuestion[],
): z.ZodType<QuizGenerationOutput, z.ZodTypeDef, unknown> {
  return z.object({ questions: buildQuestionPoolSchema(plan) }).strict();
}

export interface QuizGenerationOutput {
  questions: z.infer<typeof QuizQuestionSchema>[];
}
