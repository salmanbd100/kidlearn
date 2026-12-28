import { z } from "zod";
import { ExplainerSchema } from "../lesson/explainer.js";
import {
  AssetKindSchema,
  LOCALES,
  type Locale,
  LocaleSchema,
} from "../primitives.js";
import { QUIZ_POOL_BOUNDS } from "../quiz/pool.js";
import { QuizQuestionSchema } from "../quiz/schemas.js";
import { ContentStatusSchema } from "./admin-content.js";
import { GradeLevelSchema } from "./children.js";
import { IsoDateTimeSchema, ok } from "./envelope.js";

/** `/api/admin/ai` — the generation pipeline (FR-AI-01, FR-AI-08). */
export const GenerationJobRefSchema = z
  .object({
    jobId: z.string(),
    status: z.enum(["awaiting_review", "failed"]),
  })
  .strict();

export type GenerationJobRef = z.infer<typeof GenerationJobRefSchema>;

export const GenerationJobRefResponseSchema = ok(GenerationJobRefSchema);

/** What a batch narration can be asked for (FR-AI-04). */
export const NARRATION_ENTITIES = ["lesson", "story", "quiz"] as const;
export const NarrationEntitySchema = z.enum(NARRATION_ENTITIES);
export type NarrationEntity = z.infer<typeof NarrationEntitySchema>;

/**
 * What the CMS asks the generators for (FR-AI-01..04). Request schemas live here because
 * `apps/web` sends them too; the server re-exports them so `validate()` runs the same object.
 */
const GenerationLanguagesSchema = z
  .array(LocaleSchema)
  .min(1)
  .refine(
    (values) => new Set(values).size === values.length,
    "languages must not repeat",
  );

export const GenerateLessonSchema = z
  .object({
    gradeLevel: GradeLevelSchema,
    subjectId: z.string().uuid(),
    topicId: z.string().uuid(),
    worldId: z.string().uuid().optional(),
    lessonFocus: z.string().min(3).max(200),
    // A field rule, not an object one: the MCP tool schema extends this object.
    languages: GenerationLanguagesSchema.refine(
      (values) => LOCALES.every((locale) => values.includes(locale)),
      "a lesson is written in both languages: send en and bn",
    ).describe(
      "Both `en` and `bn`. The lesson's explainer cards are one payload holding both.",
    ),
  })
  .strict();

export type GenerateLessonBody = z.infer<typeof GenerateLessonSchema>;

export const GenerateStorySchema = z
  .object({
    gradeLevels: z
      .array(GradeLevelSchema)
      .min(1)
      .refine(
        (values) => new Set(values).size === values.length,
        "gradeLevels must not repeat",
      ),
    theme: z.string().min(3).max(200),
    worldId: z.string().uuid(),
    languages: GenerationLanguagesSchema,
    pageCount: z.number().int().min(6).max(8).optional(),
  })
  .strict();

export type GenerateStoryBody = z.infer<typeof GenerateStorySchema>;

export const GenerateQuizSchema = z
  .object({
    lessonId: z.string().uuid(),
    count: z
      .number()
      .int()
      .min(QUIZ_POOL_BOUNDS.min)
      .max(QUIZ_POOL_BOUNDS.max)
      .optional()
      .describe(
        `How many questions to write, ${QUIZ_POOL_BOUNDS.min}–${QUIZ_POOL_BOUNDS.max}; the pool size for the lesson's youngest class when omitted.`,
      ),
    languages: GenerationLanguagesSchema,
  })
  .strict();

export type GenerateQuizBody = z.infer<typeof GenerateQuizSchema>;

export const GenerateNarrationSchema = z
  .object({ entity: NarrationEntitySchema, id: z.string().uuid() })
  .strict();

export type GenerateNarrationBody = z.infer<typeof GenerateNarrationSchema>;

/** The answer to a batch generation — narration or illustrations. */
export const BatchGenerationRefSchema = z
  .object({
    jobIds: z.array(z.string()),
    skipped: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
  })
  .strict();

export type BatchGenerationRef = z.infer<typeof BatchGenerationRefSchema>;

export const BatchGenerationRefResponseSchema = ok(BatchGenerationRefSchema);

/** The review queue (FR-AI-07, FR-CMS-05..06). */
export const AI_JOB_TYPES = [
  "lesson",
  "story",
  "quiz",
  "audio",
  "image",
] as const;
export const AiJobTypeSchema = z.enum(AI_JOB_TYPES);
export type AiJobType = z.infer<typeof AiJobTypeSchema>;

export const AI_JOB_STATUSES = [
  "pending",
  "generating",
  "awaiting_review",
  "approved",
  "rejected",
  "failed",
] as const;
export const AiJobStatusSchema = z.enum(AI_JOB_STATUSES);
export type AiJobStatus = z.infer<typeof AiJobStatusSchema>;

/** The three decisions a reviewer can record (FR-AI-07). */
export const AI_REVIEW_DECISIONS = [
  "approve",
  "edit_then_approve",
  "reject",
] as const;
export const AiReviewDecisionSchema = z.enum(AI_REVIEW_DECISIONS);
export type AiReviewDecision = z.infer<typeof AiReviewDecisionSchema>;

/** Which door a job came through: our server calling a provider, or an admin's own assistant over MCP (FR-AI-10). */
export const AI_JOB_SOURCES = ["in_app", "mcp"] as const;
export const AiJobSourceSchema = z.enum(AI_JOB_SOURCES);
export type AiJobSource = z.infer<typeof AiJobSourceSchema>;

/** Which model vendor answered a call (spec 45); Cloud TTS is separate from Gemini because its quota and price are. */
export const AI_PROVIDERS = [
  "anthropic",
  "gemini",
  "google_tts",
  "openai",
] as const;
export const AiProviderSchema = z.enum(AI_PROVIDERS);
export type AiProvider = z.infer<typeof AiProviderSchema>;

/** The MCP client's `initialize` clientInfo. Self-reported: a label for reviewers, never an identity. */
export const AiJobClientSchema = z
  .object({ name: z.string(), version: z.string().nullable() })
  .strict();
export type AiJobClient = z.infer<typeof AiJobClientSchema>;

/** One rubric dimension of the AI review report (FR-AI-12): 1 misleads a child, 3 usable after edits, 5 publish as written. */
const ScoredSchema = z
  .object({
    score: z.number().int().min(1).max(5),
    rationale: z.string().min(1).max(500),
  })
  .strict();
export type ReviewScore = z.infer<typeof ScoredSchema>;

export const REVIEW_SEVERITIES = ["high", "medium", "low"] as const;

export const ReviewIssueSchema = z
  .object({
    severity: z.enum(REVIEW_SEVERITIES),
    /** Where in the draft, e.g. `quizQuestions[2].hints[0].bn`. Written by a model, so it may name nothing. */
    path: z.string(),
    locale: LocaleSchema.optional(),
    message: z.string().min(1),
    suggestion: z.string().optional(),
  })
  .strict();
export type ReviewIssue = z.infer<typeof ReviewIssueSchema>;

const reviewReportShape = {
  classFit: ScoredSchema,
  nctbAlignment: ScoredSchema,
  factualAccuracy: ScoredSchema,
  safety: ScoredSchema.extend({ concerns: z.array(z.string()) }),
  issues: z.array(ReviewIssueSchema),
};

/** The report as stored and served: a language is present when the draft was written in it. */
export const ReviewReportSchema = z
  .object({
    ...reviewReportShape,
    languageQuality: z
      .object({ en: ScoredSchema.optional(), bn: ScoredSchema.optional() })
      .strict(),
  })
  .strict();
export type ReviewReport = z.infer<typeof ReviewReportSchema>;

/**
 * What the judge is asked for: one required language score per requested locale. Built per request, not an open
 * record, because several providers' schema subsets reject open-ended `additionalProperties`.
 */
export function buildReviewReportSchema(
  languages: readonly Locale[],
): z.ZodType<ReviewReport, z.ZodTypeDef, unknown> {
  return z
    .object({
      ...reviewReportShape,
      languageQuality: z
        .object(
          Object.fromEntries(
            languages.map((language) => [language, ScoredSchema]),
          ),
        )
        .strict(),
    })
    .strict();
}

/** `skipped`: nothing was asked, by configuration or budget. `failed`: a provider was asked and gave no usable answer. */
export const REVIEW_STATUSES = ["complete", "skipped", "failed"] as const;
export const ReviewStatusSchema = z.enum(REVIEW_STATUSES);
export type ReviewStatus = z.infer<typeof ReviewStatusSchema>;

/**
 * The server's wrapper around the judge's answer, stored in `AIGenerationJob.reviewReport`. Advisory only: no
 * approval or publish path reads it (FR-AI-07). `status` is the judge's; moderation carries its own.
 */
export const ReviewReportEnvelopeSchema = z
  .object({
    status: ReviewStatusSchema,
    /** Present unless `complete`. */
    reason: z.string().optional(),
    judge: z
      .object({
        provider: AiProviderSchema,
        model: z.string(),
        promptVersion: z.string(),
      })
      .strict()
      .nullable(),
    moderation: z
      .object({
        status: ReviewStatusSchema,
        /** Meaningful only when `status` is `complete`, or when true. */
        flagged: z.boolean(),
        categories: z.array(z.string()),
        reason: z.string().optional(),
      })
      .strict(),
    report: ReviewReportSchema.optional(),
  })
  .strict();
export type ReviewReportEnvelope = z.infer<typeof ReviewReportEnvelopeSchema>;

/** The queue row's digest of the envelope. */
export const AiJobReviewSummarySchema = z
  .object({
    status: ReviewStatusSchema,
    /** The lowest rubric score, over every language; null without a report. */
    minScore: z.number().int().min(1).max(5).nullable(),
    flagged: z.boolean(),
    /** Moderation's own status: a judged draft may never have been moderated. */
    moderationStatus: ReviewStatusSchema,
  })
  .strict();
export type AiJobReviewSummary = z.infer<typeof AiJobReviewSummarySchema>;

/** One row in the queue list. */
export const AiJobSummarySchema = z
  .object({
    id: z.string(),
    type: AiJobTypeSchema,
    status: AiJobStatusSchema,
    decision: AiReviewDecisionSchema.nullable(),
    source: AiJobSourceSchema,
    /** The provider that wrote the accepted output, after any fallback; null for MCP jobs and jobs before spec 45. */
    provider: AiProviderSchema.nullable(),
    /** The model id the provider was asked for; null where `provider` is. */
    model: z.string().nullable(),
    /** The requesting admin's name; null for jobs written before it was recorded, or whose admin was removed. */
    requestedBy: z.string().nullable(),
    client: AiJobClientSchema.nullable(),
    gradeLevels: z.array(GradeLevelSchema),
    languages: z.array(LocaleSchema),
    entityLabel: z.string().nullable(),
    /** Null for media jobs, and for jobs written before the AI review existed. */
    review: AiJobReviewSummarySchema.nullable(),
    createdAt: IsoDateTimeSchema,
    reviewedAt: IsoDateTimeSchema.nullable(),
  })
  .strict();

export type AiJobSummary = z.infer<typeof AiJobSummarySchema>;

/** One content row a job created, as the review screen lists it. */
export const AI_ENTITY_RESOURCES = [
  "lessons",
  "quizzes",
  "activities",
  "stories",
] as const;
export type AiEntityResource = (typeof AI_ENTITY_RESOURCES)[number];

export const AiJobQuestionSchema = z
  .object({
    id: z.string(),
    /** `null` when the stored payload would not play, so the reviewer sees the gap rather than a shorter list. */
    definition: QuizQuestionSchema.nullable(),
  })
  .strict();
export type AiJobQuestion = z.infer<typeof AiJobQuestionSchema>;

export const AiJobEntitySchema = z
  .object({
    resource: z.enum(AI_ENTITY_RESOURCES),
    id: z.string(),
    label: z.string(),
    status: ContentStatusSchema,
    /** Lessons on the job detail only (spec 44): the cards to preview, `null` when it has none that would play. */
    explainer: ExplainerSchema.nullable().optional(),
    /** Quizzes on the job detail only (spec 48): every question in order, for its tier and hints. */
    questions: z.array(AiJobQuestionSchema).optional(),
  })
  .strict();

export type AiJobEntity = z.infer<typeof AiJobEntitySchema>;

/** An unattached media asset a job produced, and where approval will attach it. */
export const AiJobAssetSchema = z
  .object({
    id: z.string(),
    url: z.string(),
    kind: AssetKindSchema,
    language: LocaleSchema.nullable(),
    targetTable: z.string().nullable(),
    targetId: z.string().nullable(),
    /** The words the clip reads, or the resolved prompt a picture was drawn from. */
    sourceText: z.string().nullable(),
    isAttached: z.boolean(),
  })
  .strict();

export type AiJobAsset = z.infer<typeof AiJobAssetSchema>;

/** One job, with everything the review screen renders (FR-CMS-05). */
export const AiJobDetailSchema = AiJobSummarySchema.extend({
  input: z.unknown(),
  rawOutput: z.unknown(),
  reviewReport: ReviewReportEnvelopeSchema.nullable(),
  reviewerId: z.string().nullable(),
  reviewNote: z.string().nullable(),
  updatedAt: IsoDateTimeSchema,
  entities: z.array(AiJobEntitySchema),
  assets: z.array(AiJobAssetSchema),
  /**
   * Why this job cannot be approved now, or empty. Server-computed so the button and the `409` agree.
   */
  blockers: z.array(z.string()),
}).strict();

export type AiJobDetail = z.infer<typeof AiJobDetailSchema>;

/** A page of the queue, oldest first. */
export const AiJobListSchema = z
  .object({
    jobs: z.array(AiJobSummarySchema),
    total: z.number().int().nonnegative(),
  })
  .strict();

export type AiJobList = z.infer<typeof AiJobListSchema>;

/** The sidebar badge's one number (requirement 8). */
export const AiJobCountSchema = z
  .object({ awaitingReview: z.number().int().nonnegative() })
  .strict();

export type AiJobCount = z.infer<typeof AiJobCountSchema>;

/** What a decision answers with: the job as it now stands, plus what it moved. */
export const AiReviewResultSchema = z
  .object({
    job: AiJobDetailSchema,
    publishedEntities: z.array(AiJobEntitySchema),
    rejectedEntities: z.array(AiJobEntitySchema),
    attachedAssetIds: z.array(z.string()),
  })
  .strict();

export type AiReviewResult = z.infer<typeof AiReviewResultSchema>;

export const AiJobListResponseSchema = ok(AiJobListSchema);
export const AiJobDetailResponseSchema = ok(AiJobDetailSchema);
export const AiJobCountResponseSchema = ok(AiJobCountSchema);
export const AiReviewResultResponseSchema = ok(AiReviewResultSchema);

/** What this deployment can generate, so the CMS can hide what would only answer 503 (FR-AI-10). */
export const AiCapabilitiesSchema = z
  .object({
    /** True when at least one provider in that task's route has a key. */
    text: z
      .object({ lesson: z.boolean(), story: z.boolean(), quiz: z.boolean() })
      .strict(),
    image: z.boolean(),
    narration: z.boolean(),
    /** Which providers have a key — names only, never any part of a key. */
    providers: z.array(
      z.object({ id: AiProviderSchema, configured: z.boolean() }).strict(),
    ),
    mcp: z
      .object({
        enabled: z.boolean(),
        /** Connector sign-in for ChatGPT and claude.ai; false until it ships. */
        oauth: z.boolean(),
        /** The URL to configure a client with; null when MCP is off. */
        url: z.string().nullable(),
        draftsPerDay: z.number().int().positive(),
      })
      .strict(),
  })
  .strict();

export type AiCapabilities = z.infer<typeof AiCapabilitiesSchema>;

export const AiCapabilitiesResponseSchema = ok(AiCapabilitiesSchema);
