import { z } from "zod";
import { ActivityDefinitionSchema } from "../activity/schemas.js";
import { DiagramSpecSchema } from "../lesson/diagram.js";
import { ExplainerSchema } from "../lesson/explainer.js";
import {
  AssetKindSchema,
  ImageAssetRefSchema,
  LocaleSchema,
} from "../primitives.js";
import { QuizQuestionSchema } from "../quiz/schemas.js";
import { ok } from "./envelope.js";

// `/api/content` — the student-facing curriculum read API.

/** A media reference flattened for the client — no ids of rows it cannot fetch. */
export const MediaSummarySchema = z
  .object({
    id: z.string(),
    url: z.string(),
    kind: AssetKindSchema,
  })
  .strict();

/**
 * A subject's colours as data (FR-CURR-05): a flat map of token name → CSS colour. Stored as JSONB, so
 * the flatness is a contract this schema asserts, not one the database enforces.
 */
export const PaletteSchema = z.record(z.string());

/** What a subject's card can draw. Closed: a new key needs a drawing in the web app, a new subject does not. */
export const SUBJECT_ICONS = [
  "bangla",
  "english",
  "numbers",
  "science",
  "globe",
  "idea",
  "book",
] as const;
export const SubjectIconSchema = z.enum(SUBJECT_ICONS);
export type SubjectIcon = z.infer<typeof SubjectIconSchema>;

/** The column is free text, so a key this build does not know draws the default rather than failing the screen. */
export function readSubjectIcon(value: string): SubjectIcon {
  return SubjectIconSchema.catch("book").parse(value);
}

export const SubjectSummarySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    sortOrder: z.number().int(),
    palette: PaletteSchema,
    icon: SubjectIconSchema,
    /** The character that greets and cheers the child inside this subject's lessons. */
    mascot: MediaSummarySchema.nullable(),
  })
  .strict();

export const TopicSummarySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    sortOrder: z.number().int(),
  })
  .strict();

export const LessonListItemSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    sortOrder: z.number().int(),
    /** Reserved, always `null` — the settled `Lesson` model has no such column. */
    thumbnailUrl: z.string().nullable(),
    /** Reserved, always `null` — as above. */
    durationEstimateSec: z.number().int().nullable(),
    /**
     * Reserved, always `null`: the child's-locale voice-over of `title` (NFR-A11Y-01). No column
     * until the voice pipeline adds one; present so the tile that speaks it is already wired.
     */
    nameAudioUrl: z.string().nullable(),
    /**
     * Reserved, always `null`: progress is read from `GET /api/progress/lessons/{id}` so a tile
     * and the player's resume point cannot disagree by being read from two places.
     */
    progress: z.null(),
  })
  .strict();

export const LessonActivitySchema = z
  .object({
    id: z.string(),
    type: z.string(),
    schemaVersion: z.number().int(),
    /** Served as `readActivityDefinition` returns it: current version, no unknown keys. */
    definition: ActivityDefinitionSchema,
  })
  .strict();

export const LessonQuizQuestionSchema = z
  .object({
    id: z.string(),
    /** The settled schema names this `format`, not `type`. */
    format: z.string(),
    schemaVersion: z.number().int(),
    sortOrder: z.number().int(),
    definition: QuizQuestionSchema,
  })
  .strict();

/** `questions` is the set this child was served from the quiz's pool (spec 48); the admin preview carries the whole pool. */
export const LessonQuizSchema = z
  .object({
    id: z.string(),
    title: z.string().nullable(),
    questions: z.array(LessonQuizQuestionSchema),
  })
  .strict();

/** Lesson media the child hears or sees in English because their locale has none (FR-I18N-01). */
export const LessonAssetFallbacksSchema = z
  .object({
    introAudioUrl: z.boolean(),
  })
  .strict();

/** Everything the lesson player needs in one round trip. */
export const LessonDetailSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    subject: SubjectSummarySchema,
    /** Which locale supplied `introScript`. The URLs fall back independently. */
    locale: LocaleSchema,
    introScript: z.string().nullable(),
    introAudioUrl: z.string().nullable(),
    assetFallbacks: LessonAssetFallbacksSchema,
    /**
     * The Explain step's cards (spec 44), in both locales — the player picks the child's. `null` for a
     * lesson published before explainers existed, or one whose stored payload no longer parses
     * (omitted and logged, like `activity`); the player then completes the step at once.
     */
    explainer: ExplainerSchema.nullable(),
    /**
     * `null` when the lesson has no activity or points at an unpublished one (a normal authoring
     * state), which is omitted and logged rather than failing the request.
     */
    activity: LessonActivitySchema.nullable(),
    /** `null` under the same two conditions as `activity`. */
    quiz: LessonQuizSchema.nullable(),
    /**
     * Reserved, always `null`: the resume point comes from `GET /api/progress/lessons/{id}`, so a
     * cached lesson payload cannot go stale about where the child is.
     */
    progress: z.null(),
  })
  .strict();

/** A lesson's picture, taken from its own explainer so it exists without anyone authoring one. */
export const LessonThumbnailSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("image"), image: ImageAssetRefSchema }).strict(),
  z.object({ kind: z.literal("diagram"), diagram: DiagramSpecSchema }).strict(),
]);

/**
 * The lesson's picture when it is an emoji, else `null`. Not a third `LessonThumbnailSchema` kind: a web app released
 * before it would crash on a kind it does not know.
 */
const ThumbnailEmojiSchema = z.string().nullable();

/** A lesson as the subject screen lists it. */
export const SubjectLessonSchema = LessonListItemSchema.extend({
  /** Whether this child has ever finished it; a replay in progress does not take it back. */
  completed: z.boolean(),
  /** `null` when the lesson has no explainer card with a picture or diagram. */
  thumbnail: LessonThumbnailSchema.nullable(),
  thumbnailEmoji: ThumbnailEmojiSchema,
}).strict();

/** One topic heading and the lessons under it. */
export const SubjectTopicLessonsSchema = TopicSummarySchema.extend({
  lessons: z.array(SubjectLessonSchema),
}).strict();

/** A subject on the home screen, counting only the lessons this child can open. */
export const HomeSubjectSchema = SubjectSummarySchema.extend({
  /** `0` is a subject with nothing published for the child's class yet. */
  lessonsTotal: z.number().int().nonnegative(),
  lessonsDone: z.number().int().nonnegative(),
}).strict();

export const NextLessonSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    subjectId: z.string(),
    /** True only when every lesson is finished, and this one is offered again. */
    completed: z.boolean(),
    thumbnail: LessonThumbnailSchema.nullable(),
    thumbnailEmoji: ThumbnailEmojiSchema,
  })
  .strict();

export const StudentHomeResponseSchema = ok(
  z
    .object({
      subjects: z.array(HomeSubjectSchema),
      /** `null` when nothing is published for the child's class. */
      nextLesson: NextLessonSchema.nullable(),
      hasStories: z.boolean(),
    })
    .strict(),
);
export const SubjectLessonsResponseSchema = ok(
  z
    .object({
      subject: SubjectSummarySchema,
      topics: z.array(SubjectTopicLessonsSchema),
    })
    .strict(),
);
export const SubjectListResponseSchema = ok(
  z.object({ subjects: z.array(SubjectSummarySchema) }).strict(),
);
export const TopicListResponseSchema = ok(
  z.object({ topics: z.array(TopicSummarySchema) }).strict(),
);
export const LessonListResponseSchema = ok(
  z.object({ lessons: z.array(LessonListItemSchema) }).strict(),
);
export const LessonDetailResponseSchema = ok(
  z.object({ lesson: LessonDetailSchema }).strict(),
);

export type SubjectSummaryResponse = z.infer<typeof SubjectSummarySchema>;
export type HomeSubjectResponse = z.infer<typeof HomeSubjectSchema>;
export type NextLessonResponse = z.infer<typeof NextLessonSchema>;
export type StudentHomeResponse = z.infer<
  typeof StudentHomeResponseSchema
>["data"];
export type TopicSummaryResponse = z.infer<typeof TopicSummarySchema>;
export type LessonListItemResponse = z.infer<typeof LessonListItemSchema>;
export type LessonThumbnail = z.infer<typeof LessonThumbnailSchema>;
export type SubjectLessonResponse = z.infer<typeof SubjectLessonSchema>;
export type SubjectTopicLessonsResponse = z.infer<
  typeof SubjectTopicLessonsSchema
>;
export type LessonAssetFallbacks = z.infer<typeof LessonAssetFallbacksSchema>;
/** What the lesson player is handed, and what each of its five steps receives. */
export type LessonDetailResponse = z.infer<typeof LessonDetailSchema>;
