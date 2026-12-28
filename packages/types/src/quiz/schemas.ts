/** Quiz question payload schemas (FR-QUIZ-07) — source of truth for `QuizQuestion.definition` JSONB. */
import { z } from "zod";
import {
  ImageAssetRefSchema,
  LocalizedAudioSchema,
  LocalizedTextSchema,
  SCHEMA_VERSION,
} from "../primitives.js";
import {
  addAnswerOptionIssues,
  addDuplicateIdIssues,
  addHintRevealsAnswerIssues,
  addPairingIssues,
  addSingleBlankTokenIssues,
  hintRevealsAnswer,
} from "../refinements.js";
import { type QuizDifficulty, QuizDifficultySchema } from "./pool.js";

/** `satisfies` makes an entry no union member declares a compile error; the reverse is covered in `./schemas.test.ts`. */
export const QUIZ_QUESTION_TYPES = [
  "mcq",
  "match_pair",
  "drag_answer",
  "picture_select",
] as const satisfies readonly QuizQuestionDefinition["type"][];
export const QuizQuestionTypeSchema = z.enum(QUIZ_QUESTION_TYPES);
export type QuizQuestionType = z.infer<typeof QuizQuestionTypeSchema>;

/** An answer choice. Needs `text` or `image` to be perceivable — enforced per format. */
const QuizOptionSchema = z
  .object({
    id: z.string().min(1),
    text: LocalizedTextSchema.optional(),
    image: ImageAssetRefSchema.optional(),
    audio: LocalizedAudioSchema.optional(),
  })
  .strict();
export type QuizOption = z.infer<typeof QuizOptionSchema>;

/** `picture_select` is picture-first, so the image stops being optional (FR-QUIZ-04). */
const PictureQuizOptionSchema = QuizOptionSchema.extend({
  image: ImageAssetRefSchema,
});
export type PictureQuizOption = z.infer<typeof PictureQuizOptionSchema>;

/** Hint text a Class 1 child can hear in one breath; both locales, like every child-facing string. */
export const QUIZ_HINT_MAX_CHARS = 140;
export const QUIZ_HINTS_MAX = 2;

export const QuizHintSchema = z
  .object({
    en: z.string().min(1).max(QUIZ_HINT_MAX_CHARS),
    bn: z.string().min(1).max(QUIZ_HINT_MAX_CHARS),
  })
  .strict();
export type QuizHint = z.infer<typeof QuizHintSchema>;

/**
 * Spec 48: optional within `SCHEMA_VERSION` 1 — a missing `difficulty` reads as medium, missing `hints` as none.
 * Shown only after a wrong attempt (FR-QUIZ-09).
 */
const questionTuningShape = {
  difficulty: QuizDifficultySchema.optional(),
  hints: z.array(QuizHintSchema).min(1).max(QUIZ_HINTS_MAX).optional(),
};

function correctOptionText(
  options: readonly QuizOption[],
  correctOptionId: string,
): QuizOption["text"] {
  return options.find((option) => option.id === correctOptionId)?.text;
}

const McqQuestionObject = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    type: z.literal("mcq"),
    prompt: LocalizedTextSchema,
    promptAudio: LocalizedAudioSchema.optional(),
    options: z.array(QuizOptionSchema).min(3).max(4),
    correctOptionId: z.string().min(1),
    ...questionTuningShape,
  })
  .strict();

function addMcqIssues(
  value: z.infer<typeof McqQuestionObject>,
  ctx: z.RefinementCtx,
): void {
  addAnswerOptionIssues(ctx, value.options, value.correctOptionId);
  addHintRevealsAnswerIssues(ctx, value.hints, [
    correctOptionText(value.options, value.correctOptionId),
  ]);
}

export const McqQuestionSchema = McqQuestionObject.superRefine(addMcqIssues);
export type McqQuestion = z.infer<typeof McqQuestionSchema>;

const MatchPairQuestionObject = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    type: z.literal("match_pair"),
    prompt: LocalizedTextSchema,
    promptAudio: LocalizedAudioSchema.optional(),
    leftColumn: z.array(QuizOptionSchema).min(2).max(6),
    rightColumn: z.array(QuizOptionSchema).min(2).max(6),
    correctPairs: z
      .array(
        z
          .object({ leftId: z.string().min(1), rightId: z.string().min(1) })
          .strict(),
      )
      .min(1),
    ...questionTuningShape,
  })
  .strict();

function addMatchPairIssues(
  value: z.infer<typeof MatchPairQuestionObject>,
  ctx: z.RefinementCtx,
): void {
  addDuplicateIdIssues(ctx, value.leftColumn, "leftColumn");
  addDuplicateIdIssues(ctx, value.rightColumn, "rightColumn");
  addPairingIssues(
    ctx,
    value.leftColumn,
    value.rightColumn,
    value.correctPairs,
    "correctPairs",
  );

  for (const [field, column] of [
    ["leftColumn", value.leftColumn],
    ["rightColumn", value.rightColumn],
  ] as const) {
    column.forEach((option, index) => {
      if (option.text === undefined && option.image === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field, index],
          message: "each option needs text or image",
        });
      }
    });
  }

  // One side alone is just a word from the screen; both sides of a correct pair is the answer.
  value.hints?.forEach((hint, index) => {
    const isLeaking = value.correctPairs.some((pair) => {
      const left = correctOptionText(value.leftColumn, pair.leftId);
      const right = correctOptionText(value.rightColumn, pair.rightId);
      return (
        left !== undefined &&
        right !== undefined &&
        hintRevealsAnswer(hint, left) &&
        hintRevealsAnswer(hint, right)
      );
    });
    if (isLeaking) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["hints", index],
        message: "a hint must not contain the answer",
      });
    }
  });
}

export const MatchPairQuestionSchema =
  MatchPairQuestionObject.superRefine(addMatchPairIssues);
export type MatchPairQuestion = z.infer<typeof MatchPairQuestionSchema>;

const DragAnswerQuestionObject = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    type: z.literal("drag_answer"),
    prompt: LocalizedTextSchema,
    promptAudio: LocalizedAudioSchema.optional(),
    /** Carries exactly one `{blank}` token per locale — the drop position. */
    sentence: LocalizedTextSchema,
    options: z.array(QuizOptionSchema).min(2).max(4),
    correctOptionId: z.string().min(1),
    ...questionTuningShape,
  })
  .strict();

function addDragAnswerIssues(
  value: z.infer<typeof DragAnswerQuestionObject>,
  ctx: z.RefinementCtx,
): void {
  addAnswerOptionIssues(ctx, value.options, value.correctOptionId);
  addSingleBlankTokenIssues(ctx, value.sentence, "sentence");
  addHintRevealsAnswerIssues(ctx, value.hints, [
    correctOptionText(value.options, value.correctOptionId),
  ]);
}

export const DragAnswerQuestionSchema =
  DragAnswerQuestionObject.superRefine(addDragAnswerIssues);
export type DragAnswerQuestion = z.infer<typeof DragAnswerQuestionSchema>;

const PictureSelectQuestionObject = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    type: z.literal("picture_select"),
    prompt: LocalizedTextSchema,
    promptAudio: LocalizedAudioSchema.optional(),
    options: z.array(PictureQuizOptionSchema).min(3).max(4),
    correctOptionId: z.string().min(1),
    ...questionTuningShape,
  })
  .strict();

function addPictureSelectIssues(
  value: z.infer<typeof PictureSelectQuestionObject>,
  ctx: z.RefinementCtx,
): void {
  addAnswerOptionIssues(ctx, value.options, value.correctOptionId);
  addHintRevealsAnswerIssues(ctx, value.hints, [
    correctOptionText(value.options, value.correctOptionId),
  ]);
}

export const PictureSelectQuestionSchema =
  PictureSelectQuestionObject.superRefine(addPictureSelectIssues);
export type PictureSelectQuestion = z.infer<typeof PictureSelectQuestionSchema>;

export const QuizQuestionSchema = z.union([
  McqQuestionSchema,
  MatchPairQuestionSchema,
  DragAnswerQuestionSchema,
  PictureSelectQuestionSchema,
]);
export type QuizQuestionDefinition = z.infer<typeof QuizQuestionSchema>;

/** The union, indexed by the `type` literal each member carries. */
export const QUIZ_QUESTION_SCHEMAS = {
  mcq: McqQuestionSchema,
  match_pair: MatchPairQuestionSchema,
  drag_answer: DragAnswerQuestionSchema,
  picture_select: PictureSelectQuestionSchema,
} satisfies Record<QuizQuestionType, z.ZodTypeAny>;

/** A generated question carries both, though stored payloads written before spec 48 need neither. */
const generatedTuningShape = (difficulty: QuizDifficulty | undefined) => ({
  difficulty:
    difficulty === undefined ? QuizDifficultySchema : z.literal(difficulty),
  hints: z.array(QuizHintSchema).min(1).max(QUIZ_HINTS_MAX),
});

/**
 * What a generator holds a model to (spec 46): the stored rules, with `difficulty` and `hints` required. Naming a
 * `difficulty` pins it, so the pool's per-tier counts hold by construction.
 */
export function quizGenerationQuestionSchema(
  format: QuizQuestionType,
  difficulty?: QuizDifficulty,
): z.ZodType<QuizQuestionDefinition, z.ZodTypeDef, unknown> {
  const tuning = generatedTuningShape(difficulty);
  switch (format) {
    case "mcq":
      return McqQuestionObject.extend(tuning).superRefine(addMcqIssues);
    case "match_pair":
      return MatchPairQuestionObject.extend(tuning).superRefine(
        addMatchPairIssues,
      );
    case "drag_answer":
      return DragAnswerQuestionObject.extend(tuning).superRefine(
        addDragAnswerIssues,
      );
    case "picture_select":
      return PictureSelectQuestionObject.extend(tuning).superRefine(
        addPictureSelectIssues,
      );
  }
}
