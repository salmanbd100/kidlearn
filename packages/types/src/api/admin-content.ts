import { z } from "zod";
import { ExplainerSchema } from "../lesson/explainer.js";
import { StoryQuizSchema } from "../quiz/story-quiz.js";
import { GradeLevelSchema } from "./children.js";
import { PaletteSchema, SubjectIconSchema } from "./content.js";
import { IsoDateTimeSchema, ok } from "./envelope.js";

/** `/api/admin/content/*` — the curriculum as an **author** sees it (FR-CURR-04, FR-CMS-01, FR-CMS-06). */
export const CONTENT_STATUSES = ["draft", "published"] as const;
export const ContentStatusSchema = z.enum(CONTENT_STATUSES);
export type ContentStatusValue = z.infer<typeof ContentStatusSchema>;

/** The three resources the CMS manages, spelled as they appear in the path. */
export const CONTENT_RESOURCES = ["subjects", "topics", "lessons"] as const;
export const ContentResourceSchema = z.enum(CONTENT_RESOURCES);
export type ContentResourceName = z.infer<typeof ContentResourceSchema>;

/** The three with a `sortOrder` column, hence reorderable. */
export const ORDERABLE_CONTENT_RESOURCES = [
  "subjects",
  "topics",
  "lessons",
] as const;
export const OrderableContentResourceSchema = z.enum(
  ORDERABLE_CONTENT_RESOURCES,
);
export type OrderableContentResourceName = z.infer<
  typeof OrderableContentResourceSchema
>;

/** The publishing workflow, as data (FR-CMS-06). */
export const ALLOWED_CONTENT_TRANSITIONS: Record<
  ContentStatusValue,
  readonly ContentStatusValue[]
> = {
  draft: ["published"],
  published: ["draft"],
};

/** The legal next states for a status, as a fresh array. */
export function nextContentStatuses(
  from: ContentStatusValue,
): ContentStatusValue[] {
  return [...ALLOWED_CONTENT_TRANSITIONS[from]];
}

/** A published row is edited by moving it back to draft, so a half-finished edit never reaches a child. */
export function isContentEditable(status: ContentStatusValue): boolean {
  return status === "draft";
}

/** The audit stamp on every curriculum row (requirement 6). */
const AuditFieldsSchema = z.object({
  updatedBy: z.string().nullable(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

/** Both locales, always — an author edits the pair (FR-I18N-01). */
export const LocalizedNameSchema = z
  .object({ en: z.string(), bn: z.string() })
  .strict();

export const AdminSubjectSchema = AuditFieldsSchema.extend({
  id: z.string(),
  slug: z.string(),
  /** The internal label, distinct from `translations`. */
  name: z.string(),
  palette: PaletteSchema,
  icon: SubjectIconSchema,
  mascotAssetId: z.string().nullable(),
  mascotImageUrl: z.string().nullable(),
  /**
   * Position among siblings, written only by `PATCH /subjects/reorder`; contiguous from 0 after one,
   * though a newer row may share the tail index until the next.
   */
  sortOrder: z.number().int(),
  gradeLevels: z.array(GradeLevelSchema),
  status: ContentStatusSchema,
  translations: LocalizedNameSchema,
}).strict();

export type AdminSubject = z.infer<typeof AdminSubjectSchema>;

export const AdminTopicSchema = AuditFieldsSchema.extend({
  id: z.string(),
  subjectId: z.string(),
  slug: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  gradeLevels: z.array(GradeLevelSchema),
  status: ContentStatusSchema,
  translations: LocalizedNameSchema,
}).strict();

export type AdminTopic = z.infer<typeof AdminTopicSchema>;

/** A lesson's per-locale content, as the lesson form edits it. */
export const AdminLessonTranslationSchema = z
  .object({
    title: z.string(),
    introScript: z.string(),
  })
  .strict();

export const AdminLessonSchema = AuditFieldsSchema.extend({
  id: z.string(),
  topicId: z.string(),
  slug: z.string(),
  /** The internal label. Per-locale titles live under `translations`. */
  title: z.string(),
  sortOrder: z.number().int(),
  gradeLevels: z.array(GradeLevelSchema),
  status: ContentStatusSchema,
  activityId: z.string().nullable(),
  quizId: z.string().nullable(),
  /** Prefixed tokens the weekly report unions across a week. */
  conceptsIntroduced: z.array(z.string()),
  /**
   * The Explain step's cards (spec 44), language-neutral with both locales inside. `null` on a draft
   * that has none yet; publishing requires a valid one (409 `EXPLAINER_REQUIRED`).
   */
  explainer: ExplainerSchema.nullable(),
  translations: z
    .object({
      en: AdminLessonTranslationSchema,
      bn: AdminLessonTranslationSchema,
    })
    .strict(),
}).strict();

export type AdminLesson = z.infer<typeof AdminLessonSchema>;

/**
 * A lesson as the curriculum tree lists it: everything but `explainer`. The CMS fetches the whole set at once, and
 * every deck in it would be up to six cards of payload the tree never draws — the edit form reads one lesson instead.
 */
export const AdminLessonSummarySchema = AdminLessonSchema.omit({
  explainer: true,
});

export type AdminLessonSummary = z.infer<typeof AdminLessonSummarySchema>;

/** Pages in a story. A draft may be saved with fewer than `min`; publishing it may not. */
export const STORY_PAGE_BOUNDS = { min: 6, max: 8 } as const;

/** A story as the CMS lists it. */
export const AdminStorySummarySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    /** The internal label. Per-locale titles live under `translations`. */
    title: z.string(),
    theme: z.string(),
    gradeLevels: z.array(GradeLevelSchema),
    status: ContentStatusSchema,
    translations: LocalizedNameSchema,
    pageCount: z.number().int(),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .strict();

export type AdminStorySummary = z.infer<typeof AdminStorySummarySchema>;

/** Everything an admin reads before publishing a story. */
export const AdminStorySchema = AdminStorySummarySchema.extend({
  /** An empty string where a locale has no moral. */
  moral: LocalizedNameSchema,
  coverAssetId: z.string().nullable(),
  coverImageUrl: z.string().nullable(),
  /** In reading order. */
  pages: z.array(
    z
      .object({
        /** Sent back on an edit, so a page that moves keeps its narration. */
        id: z.string(),
        pageNumber: z.number().int(),
        illustrationAssetId: z.string().nullable(),
        illustrationUrl: z.string().nullable(),
        /** An empty string where a locale has no text. */
        text: LocalizedNameSchema,
      })
      .strict(),
  ),
  /** Asked after the last page. Empty when the story has no quiz. */
  quiz: StoryQuizSchema,
}).strict();

export type AdminStory = z.infer<typeof AdminStorySchema>;

export const AdminStoryResponseSchema = ok(AdminStorySchema);
export const AdminStoryListResponseSchema = ok(
  z.array(AdminStorySummarySchema),
);

export const AdminSubjectResponseSchema = ok(AdminSubjectSchema);
export const AdminSubjectListResponseSchema = ok(z.array(AdminSubjectSchema));
export const AdminTopicResponseSchema = ok(AdminTopicSchema);
export const AdminTopicListResponseSchema = ok(z.array(AdminTopicSchema));
export const AdminLessonResponseSchema = ok(AdminLessonSchema);
export const AdminLessonListResponseSchema = ok(
  z.array(AdminLessonSummarySchema),
);

export type AdminSubjectResponse = z.infer<typeof AdminSubjectResponseSchema>;
export type AdminTopicResponse = z.infer<typeof AdminTopicResponseSchema>;
export type AdminLessonResponse = z.infer<typeof AdminLessonResponseSchema>;

/** What a reorder answers with: the siblings, in their new order. */
export const ReorderedIdsSchema = z
  .object({ orderedIds: z.array(z.string()) })
  .strict();

export const ReorderedIdsResponseSchema = ok(ReorderedIdsSchema);
export type ReorderedIds = z.infer<typeof ReorderedIdsSchema>;

/** Everything the CMS can delete for good, spelled as in the path. */
export const DELETABLE_CONTENT_RESOURCES = [
  "subjects",
  "topics",
  "lessons",
  "stories",
  "quizzes",
  "activities",
  "badges",
] as const;
export type DeletableContentResourceName =
  (typeof DELETABLE_CONTENT_RESOURCES)[number];

/** What deleting a row would take with it, for the confirmation to state. */
export const DeleteImpactSchema = z
  .object({
    /** Topics inside a subject; 0 for everything else. */
    topicCount: z.number().int(),
    /** Lessons inside a subject or topic; 0 for everything else. */
    lessonCount: z.number().int(),
    /** Children who would lose lesson progress, quiz answers or an earned badge. */
    childCount: z.number().int(),
  })
  .strict();

export const DeleteImpactResponseSchema = ok(DeleteImpactSchema);
export type DeleteImpact = z.infer<typeof DeleteImpactSchema>;

export const ContentDeletedSchema = z.object({ id: z.string() }).strict();

export const ContentDeletedResponseSchema = ok(ContentDeletedSchema);
export type ContentDeleted = z.infer<typeof ContentDeletedSchema>;
