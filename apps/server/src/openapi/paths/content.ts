import { LOCALES } from "@kidlearn/types";
import {
  errorResponse,
  INTERNAL_RESPONSE,
  jsonResponse,
  UNAUTHORIZED_RESPONSE,
  VALIDATION_RESPONSE,
} from "../components.js";
import {
  LESSON_DETAIL_EXAMPLE,
  WORLD_LESSONS_EXAMPLE,
  WORLD_LIST_EXAMPLE,
} from "../examples.js";
import { pathParam, type RouteDoc } from "../route-doc.js";

/** Mounted behind `requireParent` and `requireActiveChild` in `modules/index.ts`, covering every `/api/content/*` path by construction. */

const NO_ACTIVE_CHILD_RESPONSE = errorResponse(
  "No active child profile on this session. Call `POST /api/children/{id}/activate` first — there is no grade or language to filter by until then. Also returned when the session's active profile belongs to another parent, or has since been deleted.",
  ["FORBIDDEN"],
);

/** Repeated per operation because a deep-linked reader never sees the tag description. */
const FILTERED = [
  "Filtered to `status = published` and the active child's `gradeLevel`, with text resolved to their `preferredLanguage` (falling back to English).",
  "",
  "Grade and language come **only** from the server-side child record — this API accepts no query parameters at all, so `?gradeLevel=CLASS_3` changes nothing (FR-PROF-03).",
].join("\n");

const CONTENT_ID_PARAM = (subject: string) =>
  pathParam(`id`, `The ${subject} id. Must be a uuid.`, {
    type: "string",
    format: "uuid",
  });

const contentNotFound = (what: string) =>
  errorResponse(
    `No such ${what}, **or** it is not published, **or** it is not tagged for this child's grade. All three are the same \`404\`: a \`403\` would confirm the row exists, and draft content must not be discoverable by probing (spec §7.3.4).`,
    ["NOT_FOUND"],
  );

export const CONTENT_ROUTES: RouteDoc[] = [
  {
    method: "get",
    path: "/api/content/worlds",
    operation: {
      operationId: "listWorlds",
      tags: ["Content"],
      summary:
        "List published worlds, with the child's progress and next lesson",
      description: [
        "The themed worlds the home screen renders (FR-WORLD-01..03, FR-WORLD-05).",
        "",
        "`palette` and `mascot` are what make theming data-driven: the client reads its tokens from the response rather than hard-coding a world's colours.",
        "",
        "Worlds carry no grade tagging of their own, so every published world is listed. `lessonsTotal` and `lessonsDone` count the lessons this child can open, under the same gates as `/worlds/{id}/lessons`; a `lessonsTotal` of `0` is a world with nothing for their class yet.",
        "",
        "`nextLesson` is the first unfinished lesson of the world the child played last, then of the other worlds in order. Once every lesson is finished it is the one finished longest ago, with `completed: true`. It is `null` when no lesson is published for the child's class. `hasStories` says whether the story library holds anything for them.",
      ].join("\n"),
      responses: {
        "200": jsonResponse(
          "Published worlds, ordered by slug.",
          "WorldListResponse",
          WORLD_LIST_EXAMPLE,
        ),
        "401": UNAUTHORIZED_RESPONSE,
        "403": NO_ACTIVE_CHILD_RESPONSE,
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/content/worlds/{id}/lessons",
    operation: {
      operationId: "listWorldLessons",
      tags: ["Content"],
      summary: "List a world's lessons, grouped by topic",
      description: [
        `Everything the child can do inside one world — the world screen's only request. ${FILTERED}`,
        "",
        "`World` and `Topic` are orthogonal: a lesson has one topic (its curriculum position, authored subject → topic → lesson) and one world (its setting). Navigating by world therefore crosses the subject tree sideways, which is why this endpoint exists rather than the client walking `/subjects → /topics → /lessons` and keeping the rows whose `worldId` matched — that client would be deciding content visibility for itself.",
        "",
        "Three status and grade gates apply, not one: the lesson's own, its topic's, and its subject's. A lesson tagged for this child can still sit under a topic tagged for another grade or a subject still in draft, and in both cases its curriculum position says it is not for this child.",
        "",
        "Topics are ordered by `sortOrder`, lessons by `sortOrder` within each. A topic with no visible lesson in this world is absent entirely — there are no empty sections.",
        "",
        "`world` is the same summary `/worlds` returns, so the screen can show its name and mascot when opened directly. `completed` is true once this child has finished the lesson, and stays true through a replay; `thumbnail` is the first picture or diagram among the lesson's explainer cards, `null` when it has none. `progress` remains reserved, because the resume point is still read from `GET /api/progress/lessons/{id}`.",
      ].join("\n"),
      parameters: [CONTENT_ID_PARAM("world")],
      responses: {
        "200": jsonResponse(
          "The world, and its topic sections each with their lessons. `topics` is empty when the world is published but holds nothing for this child's grade.",
          "WorldLessonsResponse",
          WORLD_LESSONS_EXAMPLE,
        ),
        "400": VALIDATION_RESPONSE,
        "401": UNAUTHORIZED_RESPONSE,
        "403": NO_ACTIVE_CHILD_RESPONSE,
        // Not `contentNotFound`: worlds carry no grade tagging, so only two of its three causes apply.
        "404": errorResponse(
          "No such world, **or** it is not published. Both are the same `404`, for the same reason as everywhere else in this tag: a `403` would confirm the row exists. A *published* world holding nothing for this child's grade is not a 404 — it answers `200` with an empty `topics` array.",
          ["NOT_FOUND"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/content/subjects",
    operation: {
      operationId: "listSubjects",
      tags: ["Content"],
      summary: "List subjects that have content for this child",
      description: [
        `Subjects with at least one published lesson for the child's grade (FR-CURR-01). ${FILTERED}`,
        "",
        "The existence check is the point: a subject whose every lesson is still in draft is omitted, so the home screen never renders a tile that opens onto nothing.",
        "",
        "`iconAsset` is a reserved field and is always `null` — the settled schema has no such column.",
      ].join("\n"),
      responses: {
        "200": jsonResponse(
          "Non-empty subjects, ordered by `sortOrder`.",
          "SubjectListResponse",
        ),
        "401": UNAUTHORIZED_RESPONSE,
        "403": NO_ACTIVE_CHILD_RESPONSE,
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/content/subjects/{id}/topics",
    operation: {
      operationId: "listSubjectTopics",
      tags: ["Content"],
      summary: "List a subject's topics",
      description: `Topics of the subject that have at least one matching lesson. ${FILTERED}`,
      parameters: [CONTENT_ID_PARAM("subject")],
      responses: {
        "200": jsonResponse(
          "Topics, ordered by `sortOrder`.",
          "TopicListResponse",
        ),
        "400": VALIDATION_RESPONSE,
        "401": UNAUTHORIZED_RESPONSE,
        "403": NO_ACTIVE_CHILD_RESPONSE,
        "404": contentNotFound("subject"),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/content/topics/{id}/lessons",
    operation: {
      operationId: "listTopicLessons",
      tags: ["Content"],
      summary: "List a topic's lessons",
      description: [
        `Lessons of the topic, as list tiles. ${FILTERED}`,
        "",
        "A lesson in an unpublished world is omitted here as well as from the detail endpoint, so the two agree: a tile that appears must open.",
        "",
        "`thumbnailUrl`, `durationEstimateSec`, `nameAudioUrl` and `progress` are reserved fields, always `null`. `nameAudioUrl` is where the voice pipeline (file 36) attaches the child's-locale reading of `title`. `progress` stays reserved: file 16 shipped `GET /api/progress/lessons/{id}` rather than a per-lesson join, so that a tile's progress and the player's resume point cannot disagree by being read from two places.",
      ].join("\n"),
      parameters: [CONTENT_ID_PARAM("topic")],
      responses: {
        "200": jsonResponse(
          "Lessons, ordered by `sortOrder`.",
          "LessonListResponse",
        ),
        "400": VALIDATION_RESPONSE,
        "401": UNAUTHORIZED_RESPONSE,
        "403": NO_ACTIVE_CHILD_RESPONSE,
        "404": contentNotFound("topic"),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/content/lessons/{id}",
    operation: {
      operationId: "getLesson",
      tags: ["Content"],
      summary: "Get a full lesson for the player",
      description: [
        `Everything the lesson player needs in one round trip. ${FILTERED}`,
        "",
        "`introScript` and `introAudioUrl` are resolved to a single locale, and `locale` reports which one supplied `introScript`. The URL falls back to English independently of it, so a Bangla intro script with English narration is a normal response.",
        "",
        "`assetFallbacks` names which of those URLs were substituted from English. It is **reporting only** — every URL is already resolved, so a client that ignored the object entirely would play identical media. The player attaches it to its `step_complete` event so the content gap is countable. A flag is `true` only where an English asset actually replaced a missing one; a lesson with no intro narration in either locale reads `false`, because that is a recording that was never made rather than a translation that is missing.",
        "",
        "`explainer`, `activity.definition` and each `quiz.questions[].definition` are the versioned JSONB payloads, passed through **whole** — see the `Explainer`, `ActivityDefinition` and `QuizQuestion` schemas. They are the one exception to locale resolution: they embed `LocalizedText`, and the engines pick the locale themselves via `@kidlearn/types`.",
        "",
        "`explainer` is the Explain step (spec 44): 3–6 cards, each a short body (≤ 60 words per locale — a rule JSON Schema cannot express) with an illustration or a declarative `DiagramSpec` the player draws as SVG, optional per-locale narration and an optional key term. It is `null` for a lesson published before explainers existed and for a stored deck that no longer parses (omitted and logged, like `activity`); the player then completes the step at once. Card narration does **not** fall back across locales — a card with no clip in the child's language shows no speaker.",
        "",
        "`activity` or `quiz` is `null` when the lesson has none, **and also** when it references one that is not itself published. A published lesson whose activity is still in review is a normal state of the authoring workflow: the activity is omitted and logged, not served, and not treated as an error.",
        "",
        "### The served quiz (spec 48, FR-QUIZ-10)",
        "",
        "A quiz is a **pool** of 5–12 questions; `quiz.questions` is the set this child is **served** from it — the class's serve size (Class 1: 5 … Class 5: 8), or the whole pool when it is no larger. The server picks the mix by fixed bands over the child's first-attempt accuracy on their last 20 answers in the lesson's subject (more `easy` after low accuracy, more `hard` after high); no model runs. Served order is easy → medium → hard, then `sortOrder`.",
        "",
        "**This GET writes.** The first read stores the served set; every reload returns the **same questions** until the quiz is submitted to `POST /api/progress/quizzes/{quizId}/responses`, which scores over that set, refuses an id outside it with `400`, and clears it so the next open is served a fresh mix. A stored set naming a question no longer in the quiz is replaced on the next read.",
        "",
        "Each question's `definition` may carry `difficulty` and up to two `hints`; the player shows a hint only after a wrong attempt (FR-QUIZ-09).",
        "",
        "### Administrator preview (`?preview=1`, FR-CMS-04)",
        "",
        "With `preview=1` **and a session an `AdminUser` row backs**, the `status` and grade filters are skipped, and unpublished activities and quizzes are included rather than omitted — a reviewer looking at a lesson whose activity is still in review needs to see the activity. The quiz is the **whole pool**, not a served mix, and no served set is stored. The response shape is identical, which is the point: the CMS mounts the real student player against it.",
        "",
        "**The parameter requests the mode; the session grants it.** Sent by a child, a parent, or nobody at all, it is ignored entirely and a draft lesson still answers `404`. Preview also takes `lang`, because there is no child row to read a locale from.",
        "",
        "Nothing is written in preview. Every endpoint that records progress or an event is behind the parent and active-child guards, which an admin session cannot pass at all.",
      ].join("\n"),
      parameters: [
        CONTENT_ID_PARAM("lesson"),
        {
          name: "preview",
          in: "query",
          required: false,
          description:
            "`1` to request administrator preview. Ignored unless the session belongs to an administrator — see the description above.",
          schema: { type: "string", enum: ["1"] },
        },
        {
          name: "lang",
          in: "query",
          required: false,
          description:
            "Which locale to render an administrator preview in. Ignored outside preview, where the locale comes from the child's profile. An unrecognised value previews in English rather than failing.",
          schema: { type: "string", enum: [...LOCALES] },
        },
      ],
      responses: {
        "200": jsonResponse(
          "The lesson, its world, and its activity and quiz payloads.",
          "LessonDetailResponse",
          LESSON_DETAIL_EXAMPLE,
        ),
        "400": VALIDATION_RESPONSE,
        "401": UNAUTHORIZED_RESPONSE,
        "403": NO_ACTIVE_CHILD_RESPONSE,
        "404": errorResponse(
          "No such lesson, **or** any one of its four gates is shut: the lesson's own `status` and grade tags, its world's `status`, its topic's `status` and grade tags, or that topic's subject's. All of them are the same `404`, for the reason every `404` in this tag gives — a `403` would confirm the row exists (spec §7.3.4).\n\n**The topic and subject gates are not redundant.** A lesson tagged for this child can sit under a topic tagged for another grade or a subject still in draft, and in both cases its curriculum position says it is not for this child — the same reasoning `/worlds/{id}/lessons` gives. They were missing here until file 40: withdrawing a topic to draft removed its lessons from every list and left a bookmarked lesson URL playing, recording progress and paying out against unreviewed curriculum. `POST /api/progress/lessons/{id}/*` applies the identical clause, because the two disagreeing is the failure mode.",
          ["NOT_FOUND"],
        ),
        "500": errorResponse(
          "Either an unexpected error, or a **published** activity or quiz question whose JSONB fails validation against `@kidlearn/types`. The latter is a server-side content bug rather than a client error, so it is logged with the offending row id and answered with a fixed message carrying no part of the payload.",
          ["INTERNAL"],
        ),
      },
    },
  },
];
