import {
  ADMIN_UNAUTHORIZED_RESPONSE,
  errorResponse,
  INTERNAL_RESPONSE,
  jsonResponse,
  VALIDATION_RESPONSE,
} from "../components.js";
import type { RouteDoc } from "../route-doc.js";

export const ADMIN_ROUTES: RouteDoc[] = [
  {
    method: "get",
    path: "/api/admin/me",
    operation: {
      operationId: "getCurrentAdmin",
      tags: ["Admin"],
      summary: "Who am I (admin)",
      description: [
        "Returns the signed-in administrator. What the CMS shell calls to decide between the dashboard and the login screen, and what names the admin in the sidebar footer.",
        "",
        "**A separate principal from a parent, not a parent with extra rights** (spec §4.3). Admins have a better-auth instance and a cookie of their own, so this reads only the admin's: a parent signed in to the same browser gets a `401` here, and an admin gets a `401` from `GET /api/auth/me` in return. The two share one `user` table, so the `AdminUser` row is still checked: it exists for an admin's identity and never for a Google sign-in.",
        "",
        "**Admin sessions last 12 hours from sign-in** — every `/api/admin/*` path, not only this one. The limit counts from the session's creation, so activity does not extend it; past it the session is revoked and the call answers `401`, which is the CMS's cue to show the login screen.",
        "",
        "**Never provisions anything.** Unlike `GET /api/auth/me`, which creates the `Parent` row on a first request, an admin exists only because `pnpm --filter server seed:admin` created one. A session with no matching row is a mistake, not a new account.",
        "",
        "Three fields and no more. `role` is withheld deliberately: there is one flat admin role at MVP, and publishing the column would invite a client to branch on a distinction the server does not make. `authUserId` is an internal join key.",
      ].join("\n"),
      responses: {
        "200": jsonResponse(
          "The signed-in administrator's id, name and email.",
          "AdminIdentityResponse",
        ),
        "401": ADMIN_UNAUTHORIZED_RESPONSE,
        "403": errorResponse(
          "Authenticated, but no `AdminUser` row claims this identity. `403` rather than `404`: the session is real and the caller knows who they are; what they lack is authorisation.",
          ["FORBIDDEN"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/admin/analytics/overview",
    operation: {
      operationId: "getPlatformOverview",
      tags: ["Admin"],
      summary: "Platform counters",
      description: [
        "The four numbers the admin analytics page renders (FR-CMS-07, basic tier): households, learner profiles, lessons finished this week, and children active today.",
        "",
        "**Aggregates only, by design.** Nothing on this response names a parent, a child or a household, which is what makes the page safe in front of an internal reviewer who has no relationship with any of them (NFR-SAFE-02). `dauToday` counts *distinct children*, not events — it is a `GROUP BY childId`, so the database returns one row per child and no other column is read.",
        "",
        "**No parameters — not a range, not a date.** Both windows are derived from the server clock and `APP_TIMEZONE` using the same `learningTimeWindow` the parent dashboard and the weekly report use, so the platform's idea of where a day or a Monday-start week begins cannot drift from a household's. There is also no input for a caller to widen the query with.",
        "",
        "`generatedAt` exists because the page has a refresh button and nothing else on it moves: without it a reviewer cannot tell a quiet platform from a stale tab.",
        "",
        "Progress per class and subject is `GET /api/admin/analytics/progress`. Retention curves and usage over time are Phase 2 per FR-CMS-07.",
      ].join("\n"),
      responses: {
        "200": jsonResponse(
          "Platform totals and the two windowed counts, with the instant they were read.",
          "PlatformOverviewResponse",
        ),
        "401": ADMIN_UNAUTHORIZED_RESPONSE,
        "403": errorResponse(
          "Authenticated, but not an administrator. See `GET /api/admin/me`.",
          ["FORBIDDEN"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/admin/analytics/progress",
    operation: {
      operationId: "getClassProgressReport",
      tags: ["Admin"],
      summary: "Progress by class and subject",
      description: [
        "How far each class has got in each subject (FR-CMS-07). All five classes are returned, including those with no children, and each lists only the subjects that have a lesson it can open.",
        "",
        "**Totals only.** Nothing here names a child or carries a child's id (NFR-SAFE-02).",
        "",
        "**A class with one to four children is withheld**: `isWithheld` is `true` and `subjects` is empty, because totals over so few would describe a particular child. The same limit applies to each subject: when one to four children have started it, its own `isWithheld` is `true` and its figures are `null`, and when one to four have a quiz score, `averageScore` is `null` and `isAverageScoreWithheld` is `true`.",
        "",
        "**Only children whose parent has accepted the current consent text are counted**, in `children` and in every figure.",
        "",
        "Children are counted by their **current** class, and lessons by the visibility rule the student screens use, so unpublishing a lesson removes it from both sides of `percent` and the figures agree with the parent dashboard.",
        "",
        "`percent` is completions divided by children × lessons, and is also `null` for a class with no children: nobody has failed to progress there. `averageScore` is the mean of each child's best score per lesson, and is also `null` before any quiz.",
      ].join("\n"),
      responses: {
        "200": jsonResponse(
          "Every class, Class 1 first, with its subjects in curriculum order.",
          "ClassProgressReportResponse",
        ),
        "401": ADMIN_UNAUTHORIZED_RESPONSE,
        "403": errorResponse(
          "Authenticated, but not an administrator. See `GET /api/admin/me`.",
          ["FORBIDDEN"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/admin/parents",
    operation: {
      operationId: "listParents",
      tags: ["Admin"],
      summary: "List parents and their children",
      description: [
        "Every household, newest first, a page at a time (FR-CMS-08).",
        "",
        "**A child is withheld until their parent has accepted the current consent text**, because earlier texts said only the parent could see them (NFR-SAFE-02). Such a parent is still listed, with `hasCurrentConsent: false`, a `childCount` and an empty `children`. Search follows the same rule, so searching for a withheld child's name finds nothing.",
        "",
        "A child is an id, a first name and a class. Age, language, avatar and progress are left out on purpose; progress is only available as totals, from `GET /api/admin/analytics/progress`.",
        "",
        "`signUpSource` and `signUpCampaign` name the post a parent signed up from, or are `null` (FR-AUTH-08).",
        "",
        "The query string of this path is redacted from the request log, since `q` is usually a name or an email address.",
      ].join("\n"),
      parameters: [
        {
          name: "q",
          in: "query",
          required: false,
          description:
            "Case-insensitive match on a parent's name or email, or a visible child's first name.",
          schema: { type: "string", maxLength: 100 },
        },
        {
          name: "limit",
          in: "query",
          required: false,
          description: "Page size.",
          schema: { type: "integer", minimum: 1, maximum: 100, default: 25 },
        },
        {
          name: "before",
          in: "query",
          required: false,
          description:
            "The previous page's `nextCursor`, passed back unchanged.",
          schema: { type: "string" },
        },
      ],
      responses: {
        "200": jsonResponse(
          "One page of parents, with the total that match.",
          "AdminParentPageResponse",
        ),
        "400": VALIDATION_RESPONSE,
        "401": ADMIN_UNAUTHORIZED_RESPONSE,
        "403": errorResponse(
          "Authenticated, but not an administrator. See `GET /api/admin/me`.",
          ["FORBIDDEN"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
];
