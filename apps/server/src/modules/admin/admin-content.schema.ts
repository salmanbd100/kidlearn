import {
  ContentStatusSchema,
  ExplainerSchema,
  GradeLevelSchema,
  PaletteSchema,
  STORY_PAGE_BOUNDS,
  StoryQuizSchema,
  SubjectIconSchema,
} from "@kidlearn/types";
import { z } from "zod";

// Same enum the child API validates against, so the two cannot disagree on a grade.
export const AdminGradeLevelSchema = GradeLevelSchema;

const SlugSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "slug must be lowercase alphanumeric words separated by single hyphens",
  );

const AdminLabelSchema = z.string().min(1).max(200);

/** At least one grade: content no grade can see is content nobody can see. */
const GradeLevelsSchema = z.array(AdminGradeLevelSchema).min(1);

const LocalizedNameSchema = z
  .object({ en: z.string().min(1).max(200), bn: z.string().min(1).max(200) })
  .strict();

const LessonTranslationSchema = z
  .object({
    title: z.string().min(1).max(200),
    introScript: z.string().min(1).max(2000),
  })
  .strict();

const LessonTranslationsSchema = z
  .object({ en: LessonTranslationSchema, bn: LessonTranslationSchema })
  .strict();

export const AdminContentIdParamsSchema = z
  .object({ id: z.string().uuid() })
  .strict();

export type AdminContentIdParams = z.infer<typeof AdminContentIdParamsSchema>;

export const AdminTopicListQuerySchema = z
  .object({
    subjectId: z.string().uuid().optional(),
  })
  .strict();

export const AdminLessonListQuerySchema = z
  .object({
    topicId: z.string().uuid().optional(),
  })
  .strict();

export type AdminTopicListQuery = z.infer<typeof AdminTopicListQuerySchema>;
export type AdminLessonListQuery = z.infer<typeof AdminLessonListQuerySchema>;

export const SubjectCreateSchema = z
  .object({
    slug: SlugSchema,
    name: AdminLabelSchema,
    palette: PaletteSchema.optional(),
    icon: SubjectIconSchema.optional(),
    mascotAssetId: z.string().uuid().nullable().optional(),
    gradeLevels: GradeLevelsSchema,
    translations: LocalizedNameSchema,
  })
  .strict();

export const TopicCreateSchema = z
  .object({
    subjectId: z.string().uuid(),
    slug: SlugSchema,
    name: AdminLabelSchema,
    gradeLevels: GradeLevelsSchema,
    translations: LocalizedNameSchema,
  })
  .strict();

export const LessonCreateSchema = z
  .object({
    topicId: z.string().uuid(),
    slug: SlugSchema,
    title: AdminLabelSchema,
    gradeLevels: GradeLevelsSchema,
    conceptsIntroduced: z
      .array(
        z
          .string()
          .regex(
            /^(letter|word|number):.+$/,
            "concept must be prefixed `letter:`, `word:` or `number:`",
          ),
      )
      .max(50)
      .optional(),
    activityId: z.string().uuid().nullable().optional(),
    quizId: z.string().uuid().nullable().optional(),
    /** Strict on write, as activity definitions are. `null` clears it; a draft may have none. */
    explainer: ExplainerSchema.nullable().optional(),
    translations: LessonTranslationsSchema,
  })
  .strict();

const storyText = (max: number) => {
  const text = z.string().trim().min(1).max(max);
  return z.object({ en: text, bn: text }).strict();
};

const StoryPageCreateSchema = z
  .object({
    illustrationAssetId: z.string().uuid().nullable().optional(),
    text: storyText(1000),
  })
  .strict();

const StoryPageUpdateSchema = StoryPageCreateSchema.extend({
  /** An existing page. Omitted for a new one. */
  id: z.string().uuid().optional(),
}).strict();

export const StoryCreateSchema = z
  .object({
    slug: SlugSchema,
    theme: z.string().trim().min(1).max(200),
    gradeLevels: GradeLevelsSchema,
    coverAssetId: z.string().uuid().nullable().optional(),
    title: storyText(200),
    moral: storyText(500),
    /** In reading order. A short draft may be saved; publishing asks for `STORY_PAGE_BOUNDS.min`. */
    pages: z.array(StoryPageCreateSchema).min(1).max(STORY_PAGE_BOUNDS.max),
    /** The whole quiz, in the order asked. An empty list removes it. */
    quiz: StoryQuizSchema.optional(),
  })
  .strict();

// The create shape, all optional, minus parent pointers (moving content between parents is a separate operation) and the slug, which
// `content:load`, `content:push` and badge rules find a row by.
const atLeastOneField = <TSchema extends z.ZodTypeAny>(schema: TSchema) =>
  // Cast: refine's z.infer<TSchema> is unresolved while TSchema is generic; every caller passes a
  // .partial() object schema, so this asserts a constraint the generic cannot express.
  schema.refine((value) => Object.keys(value as object).length > 0, {
    message: "Provide at least one field to update",
  });

export const SubjectUpdateSchema = atLeastOneField(
  SubjectCreateSchema.omit({ slug: true }).partial().strict(),
);

export const TopicUpdateSchema = atLeastOneField(
  TopicCreateSchema.omit({ slug: true, subjectId: true }).partial().strict(),
);

export const LessonUpdateSchema = atLeastOneField(
  LessonCreateSchema.omit({ slug: true, topicId: true }).partial().strict(),
);

const StoryUpdateFieldsSchema = StoryCreateSchema.omit({ slug: true })
  .extend({
    pages: z.array(StoryPageUpdateSchema).min(1).max(STORY_PAGE_BOUNDS.max),
  })
  .partial()
  .strict();

export const StoryUpdateSchema = atLeastOneField(StoryUpdateFieldsSchema);

export type StoryCreateBody = z.infer<typeof StoryCreateSchema>;
export type StoryUpdateBody = z.infer<typeof StoryUpdateFieldsSchema>;
export type SubjectCreateBody = z.infer<typeof SubjectCreateSchema>;
export type TopicCreateBody = z.infer<typeof TopicCreateSchema>;
export type LessonCreateBody = z.infer<typeof LessonCreateSchema>;
export type SubjectUpdateBody = z.infer<typeof SubjectUpdateSchema>;
export type TopicUpdateBody = z.infer<typeof TopicUpdateSchema>;
export type LessonUpdateBody = z.infer<typeof LessonUpdateSchema>;

export const TransitionSchema = z.object({ to: ContentStatusSchema }).strict();

export type TransitionBody = z.infer<typeof TransitionSchema>;

export const ReorderSchema = z
  .object({
    parentId: z.string().uuid().optional(),
    orderedIds: z.array(z.string().uuid()).min(1).max(500),
  })
  .strict();

export type ReorderBody = z.infer<typeof ReorderSchema>;
