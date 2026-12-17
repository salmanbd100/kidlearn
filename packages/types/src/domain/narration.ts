import { z } from "zod";

/** One highlightable run of a narrated text (`StoryPage.text`, an explainer card's `body`): character offsets plus when the narration reaches it. */
export const NarrationSpanSchema = z
  .object({
    /** Inclusive character offset into the narrated text. */
    start: z.number().int().nonnegative(),
    /** Exclusive character offset. */
    end: z.number().int().nonnegative(),
    /** Milliseconds from the start of the narration clip. */
    tMs: z.number().int().nonnegative(),
  })
  .strict();

/** Word- or sentence-level narration timing for the reader's follow-along highlight (FR-STORY-02). */
export const NarrationTimingsSchema = z
  .object({
    unit: z.enum(["word", "sentence"]),
    /** In playback order. An empty array is treated exactly as `null`. */
    spans: z.array(NarrationSpanSchema),
  })
  .strict();

export type NarrationSpan = z.infer<typeof NarrationSpanSchema>;
export type NarrationTimings = z.infer<typeof NarrationTimingsSchema>;
