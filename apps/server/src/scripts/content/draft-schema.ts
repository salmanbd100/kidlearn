import type { GradeLevel } from "@kidlearn/db";
import {
  ACTIVITY_SCHEMAS,
  ActivityTypeSchema,
  countWords,
  type Explainer,
  ExplainerSchema,
  LOCALES,
  LocalizedTextSchema,
  lowestGrade,
  QUIZ_DIFFICULTIES,
  QUIZ_POOL_BOUNDS,
  QUIZ_POOL_BY_CLASS,
  QUIZ_QUESTION_TYPES,
  QUIZ_TIER_MINIMUM_BY_CLASS,
  type QuizQuestionDefinition,
  quizGenerationQuestionSchema,
  STORY_PAGE_BOUNDS,
  STORY_QUIZ_BOUNDS,
} from "@kidlearn/types";
import { z } from "zod";
import { LessonCreateSchema } from "../../modules/admin/admin-content.schema.js";
import { CLASS_RULES } from "./class-rules.js";
import { findLanguageProblems } from "./language-rules.js";
import {
  findCardPictureProblems,
  findMarkProblems,
  findPictureProblems,
  findThumbnailProblems,
} from "./picture-rules.js";

const ReferenceSlugSchema = LessonCreateSchema.shape.slug;

function forwardIssues(
  ctx: z.RefinementCtx,
  error: z.ZodError,
  path: (string | number)[],
): void {
  for (const issue of error.issues) {
    ctx.addIssue({ ...issue, path: [...path, ...issue.path] });
  }
}

/**
 * Parsed with the one member its `type` names: a failure against the whole union says only "Invalid input",
 * which gives the author nothing to correct.
 */
const ActivityDraftSchema = z.unknown().transform((value, ctx) => {
  const type = z.object({ type: ActivityTypeSchema }).safeParse(value);
  if (!type.success) {
    forwardIssues(ctx, type.error, []);
    return z.NEVER;
  }
  const parsed = ACTIVITY_SCHEMAS[type.data.type].safeParse(value);
  if (parsed.success) return parsed.data;
  forwardIssues(ctx, parsed.error, []);
  return z.NEVER;
});

const QuizDraftSchema = z.array(z.unknown()).transform((items, ctx) =>
  items.flatMap((item, index): QuizQuestionDefinition[] => {
    const type = z
      .object({ type: z.enum(QUIZ_QUESTION_TYPES) })
      .safeParse(item);
    if (!type.success) {
      forwardIssues(ctx, type.error, [index]);
      return [];
    }
    const parsed = quizGenerationQuestionSchema(type.data.type).safeParse(item);
    if (parsed.success) return [parsed.data];
    forwardIssues(ctx, parsed.error, [index]);
    return [];
  }),
);

export const LessonDraftSchema = LessonCreateSchema.pick({
  slug: true,
  title: true,
  gradeLevels: true,
  conceptsIntroduced: true,
  translations: true,
})
  .extend({
    kind: z.literal("lesson"),
    subject: ReferenceSlugSchema,
    topic: ReferenceSlugSchema,
    explainer: ExplainerSchema,
    activity: ActivityDraftSchema,
    quiz: QuizDraftSchema,
  })
  .strict();
export type LessonDraft = z.infer<typeof LessonDraftSchema>;

const StoryTranslationSchema = z
  .object({
    title: z.string().min(1).max(200),
    moral: z.string().min(1).max(500),
  })
  .strict();

const PictureUrlSchema = z.string().url().startsWith("https://");

export const StoryDraftSchema = z
  .object({
    kind: z.literal("story"),
    slug: ReferenceSlugSchema,
    title: z.string().min(1).max(200),
    theme: z.string().min(1).max(200),
    gradeLevels: LessonCreateSchema.shape.gradeLevels,
    cover: PictureUrlSchema.optional(),
    translations: z
      .object({ en: StoryTranslationSchema, bn: StoryTranslationSchema })
      .strict(),
    pages: z
      .array(
        z
          .object({
            picture: PictureUrlSchema.optional(),
            text: LocalizedTextSchema,
          })
          .strict(),
      )
      .min(STORY_PAGE_BOUNDS.min)
      .max(STORY_PAGE_BOUNDS.max),
    quiz: QuizDraftSchema.refine(
      ({ length }) =>
        length >= STORY_QUIZ_BOUNDS.min && length <= STORY_QUIZ_BOUNDS.max,
      {
        message: `a story quiz has ${STORY_QUIZ_BOUNDS.min} to ${STORY_QUIZ_BOUNDS.max} questions`,
      },
    ).optional(),
  })
  .strict();
export type StoryDraft = z.infer<typeof StoryDraftSchema>;

export type ContentDraft = LessonDraft | StoryDraft;

export type DraftCheck =
  | { ok: true; draft: ContentDraft }
  | { ok: false; problems: string[] };

export function checkDraft(value: unknown): DraftCheck {
  const kind = z.object({ kind: z.string() }).safeParse(value);
  if (kind.data?.kind === "lesson") {
    const parsed = LessonDraftSchema.safeParse(value);
    if (!parsed.success) return { ok: false, problems: describe(parsed.error) };
    const { activity, explainer, quiz } = parsed.data;
    return toCheck(parsed.data, [
      ...findLanguageProblems(parsed.data),
      ...findClassRuleProblems(parsed.data),
      ...findMarkProblems(parsed.data),
      ...findCardPictureProblems(explainer.cards),
      ...findThumbnailProblems(explainer.cards),
      ...findPictureProblems(activity, "activity"),
      ...findQuizPictureProblems(quiz),
    ]);
  }
  if (kind.data?.kind === "story") {
    const parsed = StoryDraftSchema.safeParse(value);
    if (!parsed.success) return { ok: false, problems: describe(parsed.error) };
    return toCheck(parsed.data, [
      ...findLanguageProblems(parsed.data),
      ...findMarkProblems(parsed.data),
      ...findQuizPictureProblems(parsed.data.quiz ?? []),
    ]);
  }
  return { ok: false, problems: ['kind: must be "lesson" or "story"'] };
}

function toCheck(draft: ContentDraft, problems: string[]): DraftCheck {
  return problems.length > 0 ? { ok: false, problems } : { ok: true, draft };
}

function findQuizPictureProblems(
  quiz: readonly QuizQuestionDefinition[],
): string[] {
  return quiz.flatMap((question, index) =>
    findPictureProblems(question, `quiz.${index}`),
  );
}

function describe(error: z.ZodError): string[] {
  return error.issues.map(
    (issue) => `${issue.path.join(".") || "(file)"}: ${issue.message}`,
  );
}

/** A lesson tagged to several classes is held to the youngest one's rules. */
function findClassRuleProblems(draft: LessonDraft): string[] {
  const grade = lowestGrade(draft.gradeLevels, "CLASS_1");
  return [
    ...findCardProblems(draft.explainer, grade),
    ...findPoolProblems(draft.quiz, grade),
  ];
}

function findCardProblems(explainer: Explainer, grade: GradeLevel): string[] {
  const { cardCount, cardMaxWords } = CLASS_RULES[grade];
  const [fewest, most] = cardCount;
  const count = explainer.cards.length;

  const problems =
    count < fewest || count > most
      ? [
          `explainer.cards: ${grade} takes ${fewest} to ${most} cards, found ${count}`,
        ]
      : [];

  explainer.cards.forEach((card, index) => {
    for (const locale of LOCALES) {
      const words = countWords(card.body[locale]);
      if (words > cardMaxWords) {
        problems.push(
          `explainer.cards.${index}.body.${locale}: ${words} words, ${grade} allows ${cardMaxWords}`,
        );
      }
    }
  });
  return problems;
}

function findPoolProblems(
  questions: readonly QuizQuestionDefinition[],
  grade: GradeLevel,
): string[] {
  const problems: string[] = [];
  const fewest = QUIZ_POOL_BY_CLASS[grade];
  if (questions.length < fewest || questions.length > QUIZ_POOL_BOUNDS.max) {
    const range =
      fewest === QUIZ_POOL_BOUNDS.max
        ? `${fewest}`
        : `${fewest} to ${QUIZ_POOL_BOUNDS.max}`;
    problems.push(
      `quiz: ${grade} takes ${range} questions, found ${questions.length}`,
    );
  }

  const tierMinimum = QUIZ_TIER_MINIMUM_BY_CLASS[grade];
  for (const tier of QUIZ_DIFFICULTIES) {
    const count = questions.filter((one) => one.difficulty === tier).length;
    if (count < tierMinimum) {
      problems.push(
        `quiz: ${grade} needs at least ${tierMinimum} ${tier} questions, found ${count}`,
      );
    }
  }
  return problems;
}
