import { z } from "zod";
import { LocaleSchema } from "../primitives.js";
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
    languages: GenerationLanguagesSchema,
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

/** A lesson quiz asks 5–8 questions (FR-LSN-04); one constant for the generator, the MCP tools and the admin button. */
export const QUIZ_LENGTH_BOUNDS = { min: 5, max: 8 } as const;
/** What a generated lesson or a "Generate quiz" click asks for when no count is given. */
export const DEFAULT_QUIZ_LENGTH = 6;

export const GenerateQuizSchema = z
  .object({
    lessonId: z.string().uuid(),
    count: z
      .number()
      .int()
      .min(QUIZ_LENGTH_BOUNDS.min)
      .max(QUIZ_LENGTH_BOUNDS.max)
      .optional()
      .describe(
        `How many questions to write, ${QUIZ_LENGTH_BOUNDS.min}–${QUIZ_LENGTH_BOUNDS.max}; ${DEFAULT_QUIZ_LENGTH} when omitted.`,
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

/** Who wrote a job's content: our Gemini call, or an admin's own assistant over MCP (FR-AI-10). */
export const AI_JOB_SOURCES = ["gemini", "mcp"] as const;
export const AiJobSourceSchema = z.enum(AI_JOB_SOURCES);
export type AiJobSource = z.infer<typeof AiJobSourceSchema>;

/** The MCP client's `initialize` clientInfo. Self-reported: a label for reviewers, never an identity. */
export const AiJobClientSchema = z
  .object({ name: z.string(), version: z.string().nullable() })
  .strict();
export type AiJobClient = z.infer<typeof AiJobClientSchema>;

/** One row in the queue list. */
export const AiJobSummarySchema = z
  .object({
    id: z.string(),
    type: AiJobTypeSchema,
    status: AiJobStatusSchema,
    decision: AiReviewDecisionSchema.nullable(),
    source: AiJobSourceSchema,
    /** The requesting admin's name; null for jobs written before it was recorded, or whose admin was removed. */
    requestedBy: z.string().nullable(),
    client: AiJobClientSchema.nullable(),
    gradeLevels: z.array(GradeLevelSchema),
    languages: z.array(LocaleSchema),
    entityLabel: z.string().nullable(),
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

export const AiJobEntitySchema = z
  .object({
    resource: z.enum(AI_ENTITY_RESOURCES),
    id: z.string(),
    label: z.string(),
    status: ContentStatusSchema,
  })
  .strict();

export type AiJobEntity = z.infer<typeof AiJobEntitySchema>;

/** An unattached media asset a job produced, and where approval will attach it. */
export const AiJobAssetSchema = z
  .object({
    id: z.string(),
    url: z.string(),
    kind: z.enum(["video", "audio", "image"]),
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
    geminiText: z.boolean(),
    geminiImage: z.boolean(),
    narration: z.boolean(),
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
