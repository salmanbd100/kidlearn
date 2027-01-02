import {
  ActiveChildResponseSchema,
  ActivityDefinitionSchema,
  ActivityEventResponseSchema,
  ActivityEventSchema,
  AdminActivityListResponseSchema,
  AdminActivityResponseSchema,
  AdminActivitySchema,
  AdminBadgeListResponseSchema,
  AdminBadgeResponseSchema,
  AdminBadgeSchema,
  AdminIdentityResponseSchema,
  AdminIdentitySchema,
  AdminLessonListResponseSchema,
  AdminLessonResponseSchema,
  AdminLessonSchema,
  AdminLessonSummarySchema,
  AdminParentPageResponseSchema,
  AdminParentPageSchema,
  AdminQuizDetailResponseSchema,
  AdminQuizDetailSchema,
  AdminQuizListResponseSchema,
  AdminQuizQuestionResponseSchema,
  AdminQuizQuestionSchema,
  AdminQuizResponseSchema,
  AdminQuizSchema,
  AdminStoryListResponseSchema,
  AdminStoryResponseSchema,
  AdminStorySchema,
  AdminStorySummarySchema,
  AdminSubjectListResponseSchema,
  AdminSubjectResponseSchema,
  AdminSubjectSchema,
  AdminTopicListResponseSchema,
  AdminTopicResponseSchema,
  AdminTopicSchema,
  AuthMeResponseSchema,
  AuthMeSchema,
  AvatarCharacterListResponseSchema,
  AvatarCharacterSchema,
  CharacterUnlockListResponseSchema,
  CharacterUnlockSchema,
  ChildProfileListResponseSchema,
  ChildProfileResponseSchema,
  ChildProfileSchema,
  ChildStatsSchema,
  ClassProgressReportResponseSchema,
  ClassProgressReportSchema,
  CompletionStreakSchema,
  ConsentRecordResponseSchema,
  ContentDeletedResponseSchema,
  DashboardActivityItemSchema,
  DashboardLearningMinutesSchema,
  DashboardSubjectProgressSchema,
  DashboardSummaryResponseSchema,
  DashboardSummarySchema,
  DeletedResponseSchema,
  DeleteImpactResponseSchema,
  DeletionRequestResponseSchema,
  DiagramSpecSchema,
  ErrorEnvelopeSchema,
  ExplainerCardSchema,
  ExplainerSchema,
  HealthResponseSchema,
  HeartbeatResponseSchema,
  HeartbeatSchema,
  HomeSubjectSchema,
  LearningTimeReadResponseSchema,
  LearningTimeSchema,
  LessonActivitySchema,
  LessonCompletionResponseSchema,
  LessonCompletionSchema,
  LessonDetailResponseSchema,
  LessonDetailSchema,
  LessonListItemSchema,
  LessonListResponseSchema,
  LessonProgressReadResponseSchema,
  LessonProgressResponseSchema,
  LessonProgressSchema,
  LessonQuizQuestionSchema,
  LessonQuizSchema,
  LocalizedLabelSchema,
  MediaAssetListResponseSchema,
  MediaAssetResponseSchema,
  MediaAssetSchema,
  MediaSummarySchema,
  NarrationTimingsSchema,
  NewBadgeSchema,
  NewCharacterSchema,
  NextLessonSchema,
  OpenLessonClassSchema,
  OpenLessonListResponseSchema,
  OpenLessonSchema,
  OpenLessonSubjectSchema,
  ParentSummarySchema,
  PlatformOverviewResponseSchema,
  PlatformOverviewSchema,
  QuestionDeletedResponseSchema,
  QuestionDeletedSchema,
  QuizQuestionSchema,
  QuizResponsesResponseSchema,
  QuizScoreSchema,
  ReorderedIdsResponseSchema,
  ReportNoteKeySchema,
  RewardSummaryResponseSchema,
  RewardSummarySchema,
  RewardTotalsSchema,
  ServiceIdentityResponseSchema,
  SessionEventRecordSchema,
  SessionEventResponseSchema,
  StoryCompletionResponseSchema,
  StoryCompletionSchema,
  StoryDetailResponseSchema,
  StoryDetailSchema,
  StoryListResponseSchema,
  StoryPageSchema,
  StorySummarySchema,
  StudentHomeResponseSchema,
  SubjectLessonSchema,
  SubjectLessonsResponseSchema,
  SubjectListResponseSchema,
  SubjectSummarySchema,
  SubjectTopicLessonsSchema,
  TopicListResponseSchema,
  TopicSummarySchema,
  UploadSignatureResponseSchema,
  UploadSignatureSchema,
  ValidationDetailsSchema,
  WeeklyReportBadgeSchema,
  WeeklyReportJobAcceptedResponseSchema,
  WeeklyReportJobAcceptedSchema,
  WeeklyReportListResponseSchema,
  WeeklyReportListSchema,
  WeeklyReportMetricsSchema,
  WeeklyReportSchema,
} from "@kidlearn/types";
import type { ZodTypeAny } from "zod";
import {
  LessonCreateSchema,
  LessonUpdateSchema,
  ReorderSchema,
  StoryCreateSchema,
  StoryUpdateSchema,
  SubjectCreateSchema,
  SubjectUpdateSchema,
  TopicCreateSchema,
  TopicUpdateSchema,
  TransitionSchema,
} from "../modules/admin/admin-content.schema.js";
import {
  ActivityUpsertSchema,
  BadgeCreateSchema,
  BadgeUpdateSchema,
  QuestionUpsertSchema,
  QuizCreateSchema,
  QuizUpdateSchema,
} from "../modules/admin/content-editors/content-editors.schema.js";
import {
  RegisterAssetSchema,
  SignUploadSchema,
} from "../modules/admin/media/media.schema.js";
import {
  CreateChildBodySchema,
  UpdateChildBodySchema,
} from "../modules/children/children.schema.js";
import { ActivityEventBodySchema } from "../modules/events/events.schema.js";
import {
  ConsentSchema,
  DeleteAccountSchema,
} from "../modules/parent/parent.schema.js";
import {
  LessonStepBodySchema,
  QuizResponsesBodySchema,
  SessionEventBodySchema,
} from "../modules/progress/progress.schema.js";
import {
  buildComponentSchemas,
  type JsonSchemaObject,
  schemaRef,
} from "./to-json-schema.js";

/** Exported so `document.test.ts` can parse each example against its Zod schema, which is stricter than the JSON Schema (refinements are dropped). */
export const SCHEMA_DEFINITIONS: Record<string, ZodTypeAny> = {
  ErrorEnvelope: ErrorEnvelopeSchema,
  ValidationDetails: ValidationDetailsSchema,

  CreateChildBody: CreateChildBodySchema,
  UpdateChildBody: UpdateChildBodySchema,
  ConsentBody: ConsentSchema,
  DeleteAccountBody: DeleteAccountSchema,
  LessonStepBody: LessonStepBodySchema,
  ActivityEventBody: ActivityEventBodySchema,
  SessionEventBody: SessionEventBodySchema,
  QuizResponsesBody: QuizResponsesBodySchema,

  ServiceIdentityResponse: ServiceIdentityResponseSchema,
  HealthResponse: HealthResponseSchema,

  ParentSummary: ParentSummarySchema,
  AuthMe: AuthMeSchema,
  AuthMeResponse: AuthMeResponseSchema,
  ConsentRecordResponse: ConsentRecordResponseSchema,
  DeletionRequestResponse: DeletionRequestResponseSchema,
  DeletedResponse: DeletedResponseSchema,

  ChildStats: ChildStatsSchema,
  ChildProfile: ChildProfileSchema,
  ChildProfileResponse: ChildProfileResponseSchema,
  ChildProfileListResponse: ChildProfileListResponseSchema,
  ActiveChildResponse: ActiveChildResponseSchema,

  AvatarCharacter: AvatarCharacterSchema,
  AvatarCharacterListResponse: AvatarCharacterListResponseSchema,
  CharacterUnlock: CharacterUnlockSchema,
  CharacterUnlockListResponse: CharacterUnlockListResponseSchema,

  MediaSummary: MediaSummarySchema,
  SubjectSummary: SubjectSummarySchema,
  TopicSummary: TopicSummarySchema,
  LessonListItem: LessonListItemSchema,
  SubjectLesson: SubjectLessonSchema,
  HomeSubject: HomeSubjectSchema,
  NextLesson: NextLessonSchema,
  SubjectTopicLessons: SubjectTopicLessonsSchema,
  LessonActivity: LessonActivitySchema,
  LessonQuizQuestion: LessonQuizQuestionSchema,
  LessonQuiz: LessonQuizSchema,
  LessonDetail: LessonDetailSchema,
  StudentHomeResponse: StudentHomeResponseSchema,
  SubjectLessonsResponse: SubjectLessonsResponseSchema,
  SubjectListResponse: SubjectListResponseSchema,
  TopicListResponse: TopicListResponseSchema,
  LessonListResponse: LessonListResponseSchema,
  LessonDetailResponse: LessonDetailResponseSchema,

  OpenLesson: OpenLessonSchema,
  OpenLessonSubject: OpenLessonSubjectSchema,
  OpenLessonClass: OpenLessonClassSchema,
  OpenLessonListResponse: OpenLessonListResponseSchema,

  StorySummary: StorySummarySchema,
  NarrationTimings: NarrationTimingsSchema,
  StoryPage: StoryPageSchema,
  StoryDetail: StoryDetailSchema,
  StoryListResponse: StoryListResponseSchema,
  StoryDetailResponse: StoryDetailResponseSchema,

  LessonProgress: LessonProgressSchema,
  LessonProgressReadResponse: LessonProgressReadResponseSchema,
  LessonProgressResponse: LessonProgressResponseSchema,
  SessionEventRecord: SessionEventRecordSchema,
  SessionEventResponse: SessionEventResponseSchema,
  QuizScore: QuizScoreSchema,
  QuizResponsesResponse: QuizResponsesResponseSchema,

  // No request shape: the heartbeat has no body.
  Heartbeat: HeartbeatSchema,
  HeartbeatResponse: HeartbeatResponseSchema,
  ActivityEvent: ActivityEventSchema,
  ActivityEventResponse: ActivityEventResponseSchema,
  LearningTime: LearningTimeSchema,
  LearningTimeReadResponse: LearningTimeReadResponseSchema,

  // Response shapes only; the endpoint takes just a child id.
  LocalizedLabel: LocalizedLabelSchema,
  DashboardLearningMinutes: DashboardLearningMinutesSchema,
  DashboardSubjectProgress: DashboardSubjectProgressSchema,
  DashboardActivityItem: DashboardActivityItemSchema,
  DashboardSummary: DashboardSummarySchema,
  DashboardSummaryResponse: DashboardSummaryResponseSchema,

  // Response shapes only; the job derives its week from the server clock, not a parameter.
  ReportNoteKey: ReportNoteKeySchema,
  WeeklyReportBadge: WeeklyReportBadgeSchema,
  WeeklyReportMetrics: WeeklyReportMetricsSchema,
  WeeklyReport: WeeklyReportSchema,
  WeeklyReportList: WeeklyReportListSchema,
  WeeklyReportListResponse: WeeklyReportListResponseSchema,
  WeeklyReportJobAccepted: WeeklyReportJobAcceptedSchema,
  WeeklyReportJobAcceptedResponse: WeeklyReportJobAcceptedResponseSchema,

  // Response shapes only; both read the session or the server clock.
  AdminIdentity: AdminIdentitySchema,
  AdminIdentityResponse: AdminIdentityResponseSchema,
  PlatformOverview: PlatformOverviewSchema,
  PlatformOverviewResponse: PlatformOverviewResponseSchema,
  ClassProgressReport: ClassProgressReportSchema,
  ClassProgressReportResponse: ClassProgressReportResponseSchema,
  AdminParentPage: AdminParentPageSchema,
  AdminParentPageResponse: AdminParentPageResponseSchema,

  // Request schemas are the objects `validate()` runs, so a `.strict()` body rejecting `status` is rejected in the document too.
  AdminSubjectCreateBody: SubjectCreateSchema,
  AdminSubjectUpdateBody: SubjectUpdateSchema,
  AdminStoryCreateBody: StoryCreateSchema,
  AdminStoryUpdateBody: StoryUpdateSchema,
  AdminTopicCreateBody: TopicCreateSchema,
  AdminTopicUpdateBody: TopicUpdateSchema,
  AdminLessonCreateBody: LessonCreateSchema,
  AdminLessonUpdateBody: LessonUpdateSchema,
  ContentTransitionBody: TransitionSchema,
  ContentReorderBody: ReorderSchema,
  DeleteImpactResponse: DeleteImpactResponseSchema,
  ContentDeletedResponse: ContentDeletedResponseSchema,
  AdminSubject: AdminSubjectSchema,
  AdminSubjectResponse: AdminSubjectResponseSchema,
  AdminSubjectListResponse: AdminSubjectListResponseSchema,
  AdminTopic: AdminTopicSchema,
  AdminTopicResponse: AdminTopicResponseSchema,
  AdminTopicListResponse: AdminTopicListResponseSchema,
  AdminLesson: AdminLessonSchema,
  AdminLessonSummary: AdminLessonSummarySchema,
  AdminLessonResponse: AdminLessonResponseSchema,
  AdminLessonListResponse: AdminLessonListResponseSchema,
  AdminStorySummary: AdminStorySummarySchema,
  AdminStory: AdminStorySchema,
  AdminStoryResponse: AdminStoryResponseSchema,
  AdminStoryListResponse: AdminStoryListResponseSchema,
  ReorderedIdsResponse: ReorderedIdsResponseSchema,

  // Prompt input, not content, so no schema carries a `status`; nothing student-facing reads the table.

  // The Cloudinary-host rule on `url` is a Zod `.refine()`, invisible in the schema, so the operation description states it.
  MediaSignUploadBody: SignUploadSchema,
  MediaRegisterAssetBody: RegisterAssetSchema,
  MediaAsset: MediaAssetSchema,
  MediaAssetResponse: MediaAssetResponseSchema,
  MediaAssetListResponse: MediaAssetListResponseSchema,
  UploadSignature: UploadSignatureSchema,
  UploadSignatureResponse: UploadSignatureResponseSchema,

  // `definition` and `rule` are untyped in requests on purpose: the server parses them against the union member their sibling enum names,
  // so a wrong payload yields an issue naming the field. Response schemas carry the real unions.
  AdminQuizCreateBody: QuizCreateSchema,
  AdminQuizUpdateBody: QuizUpdateSchema,
  AdminQuizQuestionBody: QuestionUpsertSchema,
  AdminActivityBody: ActivityUpsertSchema,
  AdminBadgeCreateBody: BadgeCreateSchema,
  AdminBadgeUpdateBody: BadgeUpdateSchema,
  AdminQuiz: AdminQuizSchema,
  AdminQuizResponse: AdminQuizResponseSchema,
  AdminQuizListResponse: AdminQuizListResponseSchema,
  AdminQuizDetail: AdminQuizDetailSchema,
  AdminQuizDetailResponse: AdminQuizDetailResponseSchema,
  AdminQuizQuestion: AdminQuizQuestionSchema,
  AdminQuizQuestionResponse: AdminQuizQuestionResponseSchema,
  QuestionDeleted: QuestionDeletedSchema,
  QuestionDeletedResponse: QuestionDeletedResponseSchema,
  AdminActivity: AdminActivitySchema,
  AdminActivityResponse: AdminActivityResponseSchema,
  AdminActivityListResponse: AdminActivityListResponseSchema,
  AdminBadge: AdminBadgeSchema,
  AdminBadgeResponse: AdminBadgeResponseSchema,
  AdminBadgeListResponse: AdminBadgeListResponseSchema,

  // The secret appears in the create response alone; the listed shape has only its display prefix.

  // Response shapes only: no endpoint accepts a reward amount or type.
  RewardTotals: RewardTotalsSchema,
  NewBadge: NewBadgeSchema,
  NewCharacter: NewCharacterSchema,
  CompletionStreak: CompletionStreakSchema,
  LessonCompletion: LessonCompletionSchema,
  LessonCompletionResponse: LessonCompletionResponseSchema,
  RewardSummary: RewardSummarySchema,
  RewardSummaryResponse: RewardSummaryResponseSchema,
  StoryCompletion: StoryCompletionSchema,
  StoryCompletionResponse: StoryCompletionResponseSchema,

  // Registered so the activity, quiz and explainer JSONB contracts are readable from the spec alone.
  ActivityDefinition: ActivityDefinitionSchema,
  QuizQuestion: QuizQuestionSchema,
  Explainer: ExplainerSchema,
  ExplainerCard: ExplainerCardSchema,
  DiagramSpec: DiagramSpecSchema,
};

export const COMPONENT_SCHEMAS = buildComponentSchemas(SCHEMA_DEFINITIONS);

/** better-auth issues an httpOnly session cookie, no bearer token; `apiKey`/`cookie` is how OpenAPI 3.0 spells that. */
export const SECURITY_SCHEMES = {
  sessionCookie: {
    type: "apiKey",
    in: "cookie",
    name: "better-auth.session_token",
    description:
      "The parent's better-auth session cookie, set by the Google OAuth callback and sent automatically by the browser. Because this page is served from the same origin as the API, signing in at `/api/auth/google` is enough to make **Send** work on every operation that takes this cookie — leave the value box empty, there is no token to paste. Named `__Secure-better-auth.session_token` in production.\n\nThe generated code samples show this as a `Set-Cookie` request header, which is the one thing they get wrong: script cannot set that header, and nothing needs to — the browser attaches the cookie itself on a same-origin request.",
  },
  adminSessionCookie: {
    type: "apiKey",
    in: "cookie",
    name: "kidlearn-admin.session_token",
    description:
      "The administrator's session cookie, set by `POST /api/admin-auth/sign-in/email`. A cookie of its own, so an administrator and a parent can be signed in to the same browser at once. Sent automatically here too, once you are signed in to the CMS. Named `__Secure-kidlearn-admin.session_token` in production.",
  },
  cronSecret: {
    type: "http",
    scheme: "bearer",
    description:
      "`Authorization: Bearer <CRON_SECRET>`. A static shared secret from the server's environment, not a token anyone signs in for. **Try it out** in this page will not work for these operations unless you paste the secret yourself.",
  },
} as const;

/** Applied to every operation; public ones override it with `security: []`, admin ones with `ADMIN_SECURITY`. */
export const DEFAULT_SECURITY = [{ sessionCookie: [] }];

export const ADMIN_SECURITY = [{ adminSessionCookie: [] }];

export const TAGS = [
  {
    name: "Health",
    description:
      "Liveness endpoints. Database-free by design (NFR-PERF-04) so they answer while the database is asleep.",
  },
  {
    name: "Auth",
    description:
      "Google OAuth sign-in and session identity. Parents only — kidlearn has no password login and no sign-up step: the Google callback creates the identity and the first authenticated request creates the domain row.",
  },
  {
    name: "Parent Account",
    description:
      "The parent's own account: COPPA consent and account deletion.",
  },
  {
    name: "Children",
    description:
      "Learner profiles, at most five per household. Scoped entirely by the session — there is no parent id parameter anywhere on these routes.",
  },
  {
    name: "Characters",
    description:
      "Avatar characters. `GET /api/characters` lists the published starter set a brand-new profile picks from; the per-child lists additionally carry the characters that must be *earned*, flagged with whether that child has unlocked them yet (FR-GAM-05). Unlock rules are `Character.unlockRule` JSONB read against the child's ledger totals — nothing about an unlock is decided or reported by a client.",
  },
  {
    name: "Dashboard",
    description:
      "What the parent dashboard renders for one child (FR-DASH-01..04): learning minutes for three windows, per-subject completion, and the recent-activity feed — all in one request, because the screen reads them together and four calls would be four chances to leave half a dashboard on screen.\n\nEvery figure is the server's. Minutes come from `getLearningMinutes`; completion comes from `LessonProgress`; the feed from `LessonProgress` and `RewardLedger`. Nothing a client sends contributes to any of them (FR-TIME-06, spec §7).\n\n**Titles arrive in both locales**, unlike every other localised response in this API. The reader is the parent, their dashboard language is an i18next choice the server never sees, and there is no parent language column — so resolving to the *child's* language here would show an English-reading parent Bangla lesson titles inside English chrome.",
  },
  {
    name: "Reports",
    description:
      "The weekly progress report (FR-DASH-05..06): one persisted row per child per week, holding active days, learning minutes, the letters, words and numbers met for the first time, lessons and stories finished, first-attempt quiz accuracy, badges earned, and an encouraging note.\n\n**A stored snapshot, not a live query.** The figures are computed once the week has ended and read back verbatim, so content unpublished in October cannot quietly rewrite August. Regeneration for a week *replaces* its row — the unique index on `(childId, weekStart)` is what makes the history structurally incapable of holding a duplicate week, however many times either trigger fires.\n\n**Two triggers, because the free tier has no worker.** The list endpoint fills in the last completed week for the child being viewed; `POST /api/admin/jobs/weekly-reports` does it for everybody on an external schedule. Both are the same idempotent upsert.\n\n**The note is a key, not a sentence** — the client renders it through i18next, which is what makes it readable in Bangla. It is chosen by a deterministic ordered rule list, not generated; the stored `key + params` shape is what would let an LLM be swapped in behind it later without a migration.",
  },
  {
    name: "Content",
    description:
      "The student-facing curriculum. Every response is filtered to `status = published` and the active child's grade, with text resolved to their language — all of it server-side, from the child record, never from request input.",
  },
  {
    name: "Open Lessons",
    description:
      "The lessons anyone may play without an account (FR-SITE-06): the first two published lessons of every class and subject. Public, read-only, and nothing about the visitor is recorded.",
  },
  {
    name: "Stories",
    description:
      "The Story Library — reachable from the main menu at any time and never nested inside a lesson (FR-STORY-01). Filtered and localised exactly like the curriculum: `status = published`, the child's grade, their language with an English fallback, all decided server-side. Replays are unlimited and free (FR-STORY-06) — `completed` marks a cover, it never locks one.",
  },
  {
    name: "Progress",
    description:
      "What a child has done: their position in a lesson, and the append-only event log learning time is derived from. The client reports events; the server decides what they mean and when they happened (spec §7, FR-TIME-06). Every write is scoped to the session's active child and to lessons that child can actually see.",
  },
  {
    name: "Learning Time",
    description:
      "Where time comes from, and what it adds up to (FR-TIME-06, FR-DASH-02). The student surfaces post a heartbeat every 30 seconds while their tab is visible plus a milestone event now and then; nothing they send carries a timestamp, a duration or a total. The server stamps every row, drops a beat arriving under 20 seconds after the last, and derives minutes from the density of what it stored — so a refresh, a closed tab, cleared storage or an edited client state cannot lower a recorded minute. Aggregation is one service function shared by the heartbeat's own `minutesToday`, the parent dashboard and the weekly report, so no two of them can disagree about how long a child has been learning.",
  },
  {
    name: "Rewards",
    description:
      "Stars, coins, badges and streaks. Balances are `SUM(amount)` aggregates over the append-only `RewardLedger`, never stored counters, and every grant is written by one server-side service from constants it holds itself. **No endpoint anywhere in this API accepts a reward amount or a reward type** — rewards are earned, and there is no purchase path (FR-GAM-08). Replaying a lesson grants nothing: a unique index on `(childId, rewardType, sourceType, sourceId)` makes that structural rather than a check somebody could forget.\n\nBadges are data, not code: a `Badge` row carries a `ruleType` and a `rule` JSONB blob that a server-side engine interprets, so a new milestone is an admin writing a row (FR-GAM-04). Streaks are consecutive **local** days — a calendar day in the deployment's `APP_TIMEZONE`, never a device clock — with at least one completion in them (FR-GAM-06).",
  },
  {
    name: "Admin",
    description:
      "The administrator surface (spec §4.3, FR-CMS-01). A **separate principal** from a parent, not a parent with extra rights: an admin has no children and no consent record.\n\nAdmins sign in through a better-auth instance of their own, at `/api/admin-auth`, with its own cookie, so an admin and a parent can be signed in to one browser at once. Both instances share one `user` and one `session` table, so what tells the two apart is still a domain row: an `AdminUser` exists for an admin's identity and never for a Google sign-in, and `Parent` provisioning requires a Google account. Each side's guard reads only its own cookie, and answers `403` to the other's session if its token is put there.\n\nThere is **no self-service signup**. `POST /api/admin-auth/sign-up/email` is disabled for everybody, so the only way an admin exists is `pnpm --filter server seed:admin`, and re-running that seed is how a forgotten password is recovered — there is no self-service reset flow. A signed-in admin can change their own password through better-auth's `POST /api/admin-auth/change-password`, undocumented here because `apps/web` does not call it. better-auth applies its own in-memory rate limit to the login route in production; it is per-process and resets on restart, and a dedicated per-IP limiter is proposed as file 41.\n\nAnalytics here is totals only (FR-CMS-07) — platform-wide, or per class and subject. The one path that names a family is `GET /api/admin/parents` (FR-CMS-08), and it withholds a child until their parent has accepted the consent text that says administrators can see them (NFR-SAFE-02).",
  },
  {
    name: "Admin CMS: Curriculum",
    description:
      "The curriculum hierarchy — subjects, topics, lessons — and the workflow that decides what a child can see (file 32, FR-CURR-04, FR-CMS-01, FR-CMS-06).\n\n**The mirror image of the `Content` tag.** Those endpoints return `status = published` rows with text resolved to one child's language; these return every row in every status, with both locales, and the ids an editor needs. The safety property is not that this API is careful — it is that the *student* API filters, so the only thing that makes content visible here is writing `published` to the column.\n\n**`status` changes on one path only.** Create and edit bodies are `.strict()` with no `status` key, so `POST /{id}/transition` is the sole door, which moves a row between `draft` and `published`. An illegal hop is a `409` carrying `INVALID_TRANSITION` and the legal alternatives.\n\n**Publishing takes effect at once** — no staging flag, no cache, no queue — and so does unpublishing, which returns a row to `draft` while keeping it and the progress recorded against it.\n\nOrdering is a separate operation for the same reason status is: `PATCH /{resource}/reorder` writes a whole sibling set at once, because one row's position is a claim about its siblings'. Every edit here stamps `updatedBy` with the acting administrator.\n\n**Deleting is permanent** and takes children's progress on the row with it; `GET /{id}/delete-impact` says how much before anything is removed.",
  },
  {
    name: "Admin CMS: Editors",
    description:
      "The guided editors behind quizzes, their questions, activities and badges (file 33, FR-CMS-03, FR-GAM-04). Same publishing workflow as the curriculum, applied to the rows a lesson points at.\n\n**`definition` and `rule` are versioned JSONB, and the request bodies type them as untyped values on purpose.** The server parses each against the one member of the shared union its sibling enum names, so a wrong payload comes back as `definition.prompt.bn: Required` rather than the `Invalid input` a failed union produces. The full unions are the **ActivityDefinition** and **QuizQuestion** schemas, and the response bodies carry them.\n\n**A `published` row refuses an edit** with `409 EDIT_REQUIRES_UNPUBLISH`, so a half-finished change never reaches a child. Move the row back to `draft`, edit, then publish it again.",
  },
  {
    name: "Admin CMS: Media",
    description:
      "The media library: images and audio, held as Cloudinary delivery URLs (file 33, FR-CMS-02).\n\n**No file byte passes through this API.** The browser asks `POST /api/admin/media/sign` for a signature, `POST`s the file straight to Cloudinary, then registers the URL it got back with `POST /api/admin/media`. Not an optimisation — this service runs on a free tier that sleeps and has no disk, so proxying a large file through it would be a request that times out on a cold start.\n\nThe visible consequence is that an upload is two requests and can half-fail. That trade is deliberate: a file uploaded but never registered is an orphan that costs storage and is collectable; the reverse — a row pointing at nothing — is content a child cannot play.",
  },
  {
    name: "Jobs",
    description:
      "Work an external scheduler triggers, authenticated by a shared secret rather than a session — the caller is cron-job.org, which has nobody to sign in as (see the `cronSecret` scheme). Every job here only ever **recomputes** something the server already owns, and none of them read per-child data out: with a static credential sitting in a third party's configuration field, there is no human for a response to be scoped to.",
  },
];

/** A reader that honours `x-tagGroups` silently drops any tag no group names; `document.test.ts` asserts every tag is in exactly one group. */
export const TAG_GROUPS = [
  { name: "Getting started", tags: ["Health", "Auth"] },
  {
    name: "Parent & household",
    tags: ["Parent Account", "Children", "Characters", "Dashboard", "Reports"],
  },
  {
    name: "Student experience",
    tags: [
      "Content",
      "Open Lessons",
      "Stories",
      "Progress",
      "Learning Time",
      "Rewards",
    ],
  },
  {
    name: "Administration",
    tags: [
      "Admin",
      "Admin CMS: Curriculum",
      "Admin CMS: Editors",
      "Admin CMS: Media",
    ],
  },
  { name: "Automation", tags: ["Jobs"] },
];

/** `details` is `z.unknown()` and renders as an empty schema, so the example is the only place its shape is visible. */
export function errorResponse(
  description: string,
  codes: readonly string[],
  details?: unknown,
): JsonSchemaObject {
  const codeList = codes.map((code) => `\`${code}\``).join(", ");
  return {
    description: `${description}\n\nPossible \`error.code\` values: ${codeList}.`,
    content: {
      "application/json": {
        schema: schemaRef("ErrorEnvelope"),
        // Without an explicit example readers show the first `code` enum value (`VALIDATION_FAILED`) on every error.
        example: {
          error: {
            code: codes[0],
            message:
              "A developer-facing hint. Never branch on it — branch on `code`.",
            ...(details === undefined ? {} : { details }),
          },
        },
      },
    },
  };
}

/** Examples are supplied only for reads clients build against; a generated sample is useless for nested lessons, and unread examples drift. */
export function jsonResponse(
  description: string,
  schemaName: string,
  example?: unknown,
): JsonSchemaObject {
  return {
    description,
    content: {
      "application/json": {
        schema: schemaRef(schemaName),
        ...(example === undefined ? {} : { example }),
      },
    },
  };
}

export function jsonRequestBody(
  schemaName: string,
  description?: string,
): JsonSchemaObject {
  return {
    required: true,
    ...(description ? { description } : {}),
    content: { "application/json": { schema: schemaRef(schemaName) } },
  };
}

export const UNAUTHORIZED_RESPONSE = errorResponse(
  "No valid session cookie. Sign in at `GET /api/auth/google` first.",
  ["UNAUTHORIZED"],
);

export const ADMIN_UNAUTHORIZED_RESPONSE = errorResponse(
  "No valid admin session cookie, or one signed in over 12 hours ago. Sign in at `POST /api/admin-auth/sign-in/email` first; a parent's session does not count.",
  ["UNAUTHORIZED"],
);

export const VALIDATION_RESPONSE = errorResponse(
  "The request body or path parameter failed Zod validation at the route boundary; nothing reached the database. `error.details` carries `ZodError.flatten()` output — see the `ValidationDetails` schema.",
  ["VALIDATION_FAILED"],
  // `details` is `unknown` in the envelope, so a reader renders `{}`; this is the shape a form binds to.
  {
    formErrors: [],
    fieldErrors: {
      firstName: ["String must contain at least 1 character(s)"],
      age: ["Expected number, received string", "Number must be less than 7"],
    },
  },
);

export const INTERNAL_RESPONSE = errorResponse(
  "Unexpected server error. The underlying error is logged with the request id; the response never carries any part of it.",
  ["INTERNAL"],
);
