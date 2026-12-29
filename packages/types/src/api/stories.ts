import { z } from "zod";
import { NarrationTimingsSchema } from "../domain/narration.js";
import { LocaleSchema } from "../primitives.js";
import { QuizQuestionSchema } from "../quiz/schemas.js";
import { ok } from "./envelope.js";

/** `/api/content/stories` — the Story Library read API (FR-STORY-01, 04, 05, 08). */

export const StorySummarySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    /** Resolved to the child's locale, falling back to English (FR-STORY-05). */
    title: z.string(),
    /**
     * The title read aloud so a pre-reader can tell what a cover says (NFR-A11Y-01); `null` until
     * the voice pipeline records one for this story in this locale.
     */
    titleAudioUrl: z.string().nullable(),
    /** Which locale supplied `title`. `titleAudioUrl` falls back independently. */
    locale: LocaleSchema,
    /** `null` while the story has no cover art. */
    coverImageUrl: z.string().nullable(),
    pageCount: z.number().int(),
    /** Whether this child has finished this story before. */
    completed: z.boolean(),
  })
  .strict();

/** Moved to `domain/narration.ts` when explainer cards (spec 44) started sharing them; re-exported so callers keep their import. */
export {
  type NarrationSpan,
  NarrationSpanSchema,
  type NarrationTimings,
  NarrationTimingsSchema,
} from "../domain/narration.js";

export const StoryPageSchema = z
  .object({
    /**
     * 1-based reading position, derived from `sortOrder` (the `@@unique([storyId, sortOrder])`
     * column); the API speaks in page numbers because that is what a reader turns.
     */
    pageNumber: z.number().int(),
    /** `null` while the page has no illustration yet. */
    illustrationUrl: z.string().nullable(),
    /** Resolved to the child's locale, falling back to English. */
    text: z.string(),
    /**
     * Page narration in the locale `text` came from, or English if only that was recorded
     * (FR-STORY-02). `null` when neither has audio; the reader then shows the page without it.
     */
    narrationUrl: z.string().nullable(),
    /** Timing metadata for `narrationUrl`, when the recording has any. */
    narrationTimings: NarrationTimingsSchema.nullable(),
  })
  .strict();

export const StoryDetailSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    /**
     * The story's moral (FR-STORY-03) in the child's locale. `null` when no locale has one — the
     * untranslated `Story.theme` is an authoring label and is not served to a child.
     */
    moral: z.string().nullable(),
    /** The moral read aloud, for the reader's finish screen (FR-STORY-03). */
    moralAudioUrl: z.string().nullable(),
    coverImageUrl: z.string().nullable(),
    /** Which locale supplied `title` and `moral`; pages resolve independently. */
    locale: LocaleSchema,
    /** Ordered by `pageNumber`, ascending. */
    pages: z.array(StoryPageSchema),
    /** Asked after the last page, in order. Empty when the story has no quiz. */
    quiz: z.array(
      z.object({ id: z.string(), definition: QuizQuestionSchema }).strict(),
    ),
    completed: z.boolean(),
  })
  .strict();

export const StoryListResponseSchema = ok(
  z.object({ stories: z.array(StorySummarySchema) }).strict(),
);
export const StoryDetailResponseSchema = ok(
  z.object({ story: StoryDetailSchema }).strict(),
);

export type StorySummaryResponse = z.infer<typeof StorySummarySchema>;
export type StoryPageResponse = z.infer<typeof StoryPageSchema>;
export type StoryDetailResponse = z.infer<typeof StoryDetailSchema>;
