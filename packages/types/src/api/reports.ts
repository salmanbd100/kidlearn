import { z } from "zod";
import { LocalizedTextSchema } from "../primitives.js";
import { IsoDateTimeSchema, ok } from "./envelope.js";

/** `/api/children/{id}/reports` and `/api/admin/jobs/weekly-reports` — the weekly progress report (FR-DASH-05..06). */

/** Which encouraging note a week earned (FR-DASH-05). */
export const REPORT_NOTE_KEYS = [
  /** No activity at all — the one note that must not congratulate. */
  "quietWeek",
  /** Seven active days out of seven. */
  "perfectWeek",
  /** High first-attempt accuracy over enough questions to mean something. */
  "quizStar",
  /** Five or more active days. */
  "strongWeek",
  /** Five or more stories finished. */
  "bookworm",
  /** At least one lesson finished. */
  "steadyProgress",
  /** At least one story finished, but no lesson — so nothing above matched. */
  "storyTime",
  /** The fallback: something happened, but nothing was finished. */
  "gentleNudge",
] as const;

export const ReportNoteKeySchema = z.enum(REPORT_NOTE_KEYS);
export type ReportNoteKey = z.infer<typeof ReportNoteKeySchema>;

/** One badge earned inside the week. */
export const WeeklyReportBadgeSchema = z
  .object({ slug: z.string(), name: z.string() })
  .strict();

export type WeeklyReportBadge = z.infer<typeof WeeklyReportBadgeSchema>;

export const WEEKLY_KEY_TERMS_MAX = 30;

/** Everything FR-DASH-05 asks a week to report, as stored in `WeeklyReport.metrics`. */
export const WeeklyReportMetricsSchema = z
  .object({
    /** Distinct local calendar days with at least one recorded event, 0–7. */
    activeDays: z.number().int().min(0).max(7),
    /** From the same density rule the dashboard uses. */
    learningMinutes: z.number().int().min(0),
    /** The `keyTerm`s of the explainer cards in the lessons completed this week, deduplicated by their English text. */
    keyTerms: z.array(LocalizedTextSchema).max(WEEKLY_KEY_TERMS_MAX),
    lessonsCompleted: z.number().int().min(0),
    storiesCompleted: z.number().int().min(0),
    /** First-attempt accuracy as a whole percent; `null` when nothing was answered. */
    quizAccuracy: z.number().int().min(0).max(100).nullable(),
    /** How many distinct questions the accuracy above is an average of. */
    quizFirstAttempts: z.number().int().min(0),
    /** How many of those first attempts were right. */
    quizFirstAttemptsCorrect: z.number().int().min(0),
    badgesEarned: z.array(WeeklyReportBadgeSchema),
    noteKey: ReportNoteKeySchema,
    /** Interpolation values for the note's template, e.g. `{ activeDays: 7 }`. */
    noteParams: z.record(z.union([z.string(), z.number()])),
  })
  .strict();

export type WeeklyReportMetrics = z.infer<typeof WeeklyReportMetricsSchema>;

/** The pre-spec-49 shape: concept tokens split by kind instead of key terms. */
const LegacyConceptsSchema = z.object({
  newLetters: z.array(z.string()),
  newWords: z.array(z.string()),
  newNumbers: z.array(z.string()),
});

/**
 * Reads a *stored* `WeeklyReport.metrics`. The strict schema is for writes; a week stored before spec 49 carries
 * `newLetters`/`newWords`/`newNumbers`, and each becomes a key term with the same text in both locales.
 */
export function readWeeklyMetrics(
  json: unknown,
): ReturnType<typeof WeeklyReportMetricsSchema.safeParse> {
  if (typeof json === "object" && json !== null && !("keyTerms" in json)) {
    const legacy = LegacyConceptsSchema.safeParse(json);
    if (legacy.success) {
      const { newLetters, newWords, newNumbers, ...rest } = {
        ...json,
        ...legacy.data,
      };
      const keyTerms = [...newLetters, ...newWords, ...newNumbers]
        .filter((text) => text !== "")
        .slice(0, WEEKLY_KEY_TERMS_MAX)
        .map((text) => ({ en: text, bn: text }));
      return WeeklyReportMetricsSchema.safeParse({ ...rest, keyTerms });
    }
  }
  return WeeklyReportMetricsSchema.safeParse(json);
}

/** An AI-written parent note as the screen reads it: the child's first name already filled in by the server. */
export const WeeklyReportAiNoteSchema = z
  .object({ en: z.string().min(1), bn: z.string().min(1) })
  .strict();

export type WeeklyReportAiNote = z.infer<typeof WeeklyReportAiNoteSchema>;

/** One week's report as the parent screen reads it. */
export const WeeklyReportSchema = z
  .object({
    weekStart: IsoDateTimeSchema,
    /** The Sunday of the same week, inclusive. */
    weekEnd: IsoDateTimeSchema,
    metrics: WeeklyReportMetricsSchema,
    note: z.string().nullable(),
    /** Written by a model from the week's aggregate figures (FR-AI-15); `null` falls back to `metrics.noteKey`. */
    aiNote: WeeklyReportAiNoteSchema.nullable(),
    createdAt: IsoDateTimeSchema,
  })
  .strict();

export type WeeklyReport = z.infer<typeof WeeklyReportSchema>;

/** Newest week first, so `reports[0]` is the card and the rest are the history. */
export const WeeklyReportListSchema = z
  .object({ reports: z.array(WeeklyReportSchema) })
  .strict();

export type WeeklyReportList = z.infer<typeof WeeklyReportListSchema>;

export const WeeklyReportListResponseSchema = ok(WeeklyReportListSchema);

/** What one cron run computed; logged by the server, never sent — the route answers before the run ends. */
export const WeeklyReportJobResultSchema = z
  .object({
    childrenProcessed: z.number().int().min(0),
    /** Children whose generation threw. The route answers 500 when above zero. */
    childrenFailed: z.number().int().min(0),
    weekStart: IsoDateTimeSchema,
    /** Raw session events past the retention window, deleted after the reports. */
    sessionEventsPruned: z.number().int().min(0),
  })
  .strict();

export type WeeklyReportJobResult = z.infer<typeof WeeklyReportJobResultSchema>;

/** What `POST /api/admin/jobs/weekly-reports` answers: the run is accepted, not finished. */
export const WeeklyReportJobAcceptedSchema = z
  .object({
    /** `alreadyRunning` when a run was in flight and this call joined it rather than starting a second pass. */
    status: z.enum(["started", "alreadyRunning"]),
    /** When the run this call refers to began. */
    startedAt: IsoDateTimeSchema,
  })
  .strict();

export type WeeklyReportJobAccepted = z.infer<
  typeof WeeklyReportJobAcceptedSchema
>;

export const WeeklyReportJobAcceptedResponseSchema = ok(
  WeeklyReportJobAcceptedSchema,
);
