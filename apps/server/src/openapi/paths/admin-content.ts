import type { ContentStatus } from "@kidlearn/db";
import type { ContentResourceName, ContentStatusValue } from "@kidlearn/types";
import {
  ADMIN_UNAUTHORIZED_RESPONSE,
  errorResponse,
  INTERNAL_RESPONSE,
  jsonRequestBody,
  jsonResponse,
  VALIDATION_RESPONSE,
} from "../components.js";
import { pathParam, type RouteDoc } from "../route-doc.js";

type _StatusesCoverPrisma = ContentStatus extends ContentStatusValue
  ? true
  : never;
type _PrismaCoversStatuses = ContentStatusValue extends ContentStatus
  ? true
  : never;
const _contentStatusMirrorIsExhaustive: [
  _StatusesCoverPrisma,
  _PrismaCoversStatuses,
] = [true, true];
void _contentStatusMirrorIsExhaustive;

const ADMIN_FORBIDDEN_RESPONSE = errorResponse(
  "Authenticated, but not an administrator. Every signed-in *parent* lands here — see `GET /api/admin/me` for why a valid session is not enough.",
  ["FORBIDDEN"],
);

const NOT_FOUND_RESPONSE = errorResponse(
  "No row with that id. Unlike the student API, this is a plain `404` and carries no content-safety subtlety: an admin is authorised to know what exists.",
  ["NOT_FOUND"],
);

const SLUG_CONFLICT_RESPONSE = errorResponse(
  "The slug is already taken (`error.details.code` is `DUPLICATE_SLUG`), or — on a lesson — the quiz is already linked to another lesson (`QUIZ_IN_USE`), or a linked quiz, activity or picture no longer exists (`LINK_NOT_FOUND`). Slugs are unique per model for subjects, and unique *within a parent* for topics and lessons; a quiz belongs to at most one lesson.",
  ["CONFLICT"],
);

/** An edit has several ways to conflict; `error.details.code` tells them apart on one status. */
const EDIT_CONFLICT_RESPONSE = errorResponse(
  [
    'Either the quiz is already linked to another lesson (`code: "QUIZ_IN_USE"`, lessons only), a linked quiz, activity or picture no longer exists (`code: "LINK_NOT_FOUND"`), or the row is `published` (`code: "EDIT_REQUIRES_UNPUBLISH"`, with `status` and `allowed`).',
    "",
    "**The slug is fixed once created**, so a body that sends one is a `400`.",
    "",
    "**A published row refuses an edit**, so a half-finished change never reaches a child. Move it to `draft`, edit, then publish it again. `allowed` carries that first hop so a client can offer it rather than only reporting the refusal.",
  ].join("\n"),
  ["CONFLICT"],
);

const NO_STATUS_IN_BODY = [
  '**The body cannot carry `status`.** The schema is `.strict()` and has no such key, so `{ "status": "published" }` is a `400` — status moves only through `POST /{id}/transition`, which is the only path that applies the publishing checks. An edit route that accepted `status` would be a second door to publishing that skipped them.',
  "",
  "**Nor `sortOrder`.** Position is owned by the reorder endpoint, which writes a whole sibling set at once; letting one row set its own index is how two rows end up sharing one.",
  "",
  "Every write stamps `updatedBy` with the acting administrator's `AdminUser.id`.",
].join("\n");

const TRANSITION_MATRIX = [
  "| From | May become |",
  "|---|---|",
  "| `draft` | `published` |",
  "| `published` | `draft` (unpublish) |",
].join("\n");

const TRANSITION_DESCRIPTION = [
  "Moves one row through the publishing workflow (FR-CMS-06). **The only way any content's `status` changes.**",
  "",
  TRANSITION_MATRIX,
  "",
  "A status cannot transition to itself; a no-op would re-stamp `updatedBy` for a change nobody made.",
  "",
  "**Publishing is immediate visibility.** There is no staging flag and no cache: the moment this writes `published`, `GET /api/content/*` returns the row, because those queries filter on `status = published` and nothing else gates them. `published → draft` withdraws it just as immediately, keeping the row and the lesson progress attached to it.",
].join("\n");

const REORDER_DESCRIPTION = [
  "Writes a whole sibling set's `sortOrder`, `0..n-1`, in one Serializable transaction.",
  "",
  '**`orderedIds` must be exactly the sibling set** — every id, no extras, no duplicates. Anything else is a `400` whose `error.details` names what was `missing`, what was `unknown`, and whether there were duplicates. A partial payload is refused rather than applied, because "move this to index 3" is a claim about the other rows too, and two such requests racing would leave two rows sharing an index.',
  "",
  "Restated here because Zod refinements are lost in JSON Schema conversion: `parentId` is **required** for topics (the subject) and lessons (the topic), and must be omitted or ignored for subjects, which have no parent.",
].join("\n");

const AT_LEAST_ONE_FIELD =
  "At least one field is required — an empty body is a `400`. (Zod's refinement carrying that rule is dropped in JSON Schema conversion, so it is stated here rather than visible in the schema below.)";

type ResourceDoc = {
  segment: ContentResourceName;
  singular: string;
  itemSchema: string;
  listSchema: string;
  createBodySchema: string;
  updateBodySchema: string;
  summary: string;
  notes: string;
  listQueryParams: Array<Record<string, unknown>>;
  isOrderable: boolean;
};

function parentFilterParam(
  name: string,
  parent: string,
): Record<string, unknown> {
  return {
    name,
    in: "query",
    required: false,
    description: `Restrict the list to one ${parent}'s children. Omitted, the whole set is returned — which is what the CMS tree fetches once and filters client-side.`,
    schema: { type: "string", format: "uuid" },
  };
}

const RESOURCES: ResourceDoc[] = [
  {
    segment: "subjects",
    singular: "subject",
    itemSchema: "AdminSubject",
    listSchema: "AdminSubjectListResponse",
    createBodySchema: "AdminSubjectCreateBody",
    updateBodySchema: "AdminSubjectUpdateBody",
    summary: "Subjects — the top level of the curriculum tree.",
    notes:
      "Subjects have no parent, so `PATCH /subjects/reorder` orders the whole set and takes no `parentId`. A subject carries its own look (FR-CURR-05): `palette`, a flat token→colour map whose `primary` and `secondary` make the card's gradient; `icon`, one of a closed list; and `mascotAssetId`, the character its lessons show.",
    listQueryParams: [],
    isOrderable: true,
  },
  {
    segment: "topics",
    singular: "topic",
    itemSchema: "AdminTopic",
    listSchema: "AdminTopicListResponse",
    createBodySchema: "AdminTopicCreateBody",
    updateBodySchema: "AdminTopicUpdateBody",
    summary: "Topics — a subject's children, and a lesson's parent.",
    notes:
      "`subjectId` is settable on create and **absent from the edit body**: moving a topic between subjects is a reordering event on two sibling sets, not a field change, and it is out of scope for this file.",
    listQueryParams: [parentFilterParam("subjectId", "subject")],
    isOrderable: true,
  },
  {
    segment: "lessons",
    singular: "lesson",
    itemSchema: "AdminLesson",
    listSchema: "AdminLessonListResponse",
    createBodySchema: "AdminLessonCreateBody",
    updateBodySchema: "AdminLessonUpdateBody",
    summary: "Lessons — the leaf a child actually plays.",
    notes: [
      "The authored shape (FR-CMS-01): a title and intro script **in both locales**, one or more grade levels, the explainer cards of its Explain step, and the ids of the activity and quiz that make up the rest of its steps.",
      "",
      "`activityId`, `quizId` and `explainer` are all nullable, because a lesson has to be draftable before its parts exist. `explainer` is one language-neutral payload with both locales inside (spec 44) — see the `Explainer` schema; it is validated strictly on write, and `null` clears it. Restated because Zod refinements are lost in JSON Schema conversion: 3–6 cards with **unique `id`s**; a title and body in both locales that are **not blank**, and ≤ 60 words of body per locale; an image or a diagram as the layout requires (`example` may have neither); a card image's `alt` in **both locales**; narration timing spans that lie **inside that locale's body**; and each diagram within its kind's bounds — a number line's `marks` and `highlight` sit **on a tick**. Its card images and narration are library URLs, not `MediaAsset` ids, which is why publishing looks them up (below).",
      "",
      "`conceptsIntroduced` are the prefixed tokens the weekly report unions across a week — `letter:A`, `word:apple`, `number:7` (file 30). The prefix is validated, because a typo produces a token no report will ever match and no error anyone will ever see.",
      "",
      "`topicId` is settable on create and absent from the edit body — see Topics.",
      "",
      "**Changing a locale's `introScript` removes its narration**, because the clip reads the old words; the file stays in the media library.",
      "",
      "**The list leaves `explainer` out** (`AdminLessonSummary`): the CMS fetches every lesson at once to build its tree, and the decks would be most of that payload. `GET /lessons/{id}` returns the whole lesson.",
    ].join("\n"),
    listQueryParams: [parentFilterParam("topicId", "topic")],
    isOrderable: true,
  },
];

const GUARD_RESPONSES = {
  "401": ADMIN_UNAUTHORIZED_RESPONSE,
  "403": ADMIN_FORBIDDEN_RESPONSE,
  "500": INTERNAL_RESPONSE,
};

function pascal(segment: string): string {
  return segment.charAt(0).toUpperCase() + segment.slice(1);
}

function docsFor(resource: ResourceDoc): RouteDoc[] {
  const base = `/api/admin/content/${resource.segment}`;
  const id = pathParam("id", `The ${resource.singular}'s id.`, {
    type: "string",
    format: "uuid",
  });

  const docs: RouteDoc[] = [
    {
      method: "get",
      path: base,
      operation: {
        operationId: `listAdmin${pascal(resource.segment)}`,
        tags: ["Admin CMS: Curriculum"],
        summary: `List ${resource.segment}`,
        description: [
          resource.summary,
          "",
          "**Unfiltered by status, deliberately.** The student API returns `published` rows and nothing else; this one exists to show drafts, and every row carries the `status` that decides whether a child can see it.",
          "",
          "Text arrives in **both locales** under `translations`, unlike `/api/content/*`, which resolves to the child's language. An author edits the pair.",
          "",
          resource.notes,
        ].join("\n"),
        parameters: resource.listQueryParams,
        responses: {
          "200": jsonResponse(
            `Every ${resource.singular}, ordered as the CMS tree renders them.`,
            resource.listSchema,
          ),
          ...(resource.listQueryParams.length > 0
            ? { "400": VALIDATION_RESPONSE }
            : {}),
          ...GUARD_RESPONSES,
        },
      },
    },
    {
      method: "post",
      path: base,
      operation: {
        operationId: `createAdmin${pascal(resource.singular)}`,
        tags: ["Admin CMS: Curriculum"],
        summary: `Create a ${resource.singular}`,
        description: [
          `Creates a ${resource.singular} as **\`draft\`** — the only status a create can produce, and not a field the caller supplies.`,
          "",
          NO_STATUS_IN_BODY,
          "",
          "New rows are appended: `sortOrder` is set to one past the current highest among the siblings.",
          "",
          resource.notes,
        ].join("\n"),
        requestBody: jsonRequestBody(resource.createBodySchema),
        responses: {
          "201": jsonResponse(
            `The created ${resource.singular}, status \`draft\`.`,
            `${resource.itemSchema}Response`,
          ),
          "400": VALIDATION_RESPONSE,
          ...GUARD_RESPONSES,
          "404": NOT_FOUND_RESPONSE,
          "409": SLUG_CONFLICT_RESPONSE,
        },
      },
    },
    {
      method: "get",
      path: `${base}/{id}`,
      operation: {
        operationId: `getAdmin${pascal(resource.singular)}`,
        tags: ["Admin CMS: Curriculum"],
        summary: `Read one ${resource.singular}`,
        description: [
          `One ${resource.singular} in the authoring shape, whatever its status.`,
          "",
          resource.notes,
        ].join("\n"),
        parameters: [id],
        responses: {
          "200": jsonResponse(
            `The ${resource.singular}.`,
            `${resource.itemSchema}Response`,
          ),
          "400": VALIDATION_RESPONSE,
          ...GUARD_RESPONSES,
          "404": NOT_FOUND_RESPONSE,
        },
      },
    },
    {
      method: "patch",
      path: `${base}/{id}`,
      operation: {
        operationId: `updateAdmin${pascal(resource.singular)}`,
        tags: ["Admin CMS: Curriculum"],
        summary: `Edit a ${resource.singular}`,
        description: [
          `Partial edit. ${AT_LEAST_ONE_FIELD}`,
          "",
          "**A `published` row refuses an edit** with a `409` — move it back to `draft` first. See that response below for why.",
          "",
          NO_STATUS_IN_BODY,
          "",
          "`translations`, if present, must carry **both** locales. A partial translation write is what produces content that falls back to English part-way through a Bangla learner's session (FR-I18N-01), and the CMS form submits the pair together in any case.",
          "",
          resource.notes,
        ].join("\n"),
        parameters: [id],
        requestBody: jsonRequestBody(resource.updateBodySchema),
        responses: {
          "200": jsonResponse(
            `The updated ${resource.singular}.`,
            `${resource.itemSchema}Response`,
          ),
          "400": VALIDATION_RESPONSE,
          ...GUARD_RESPONSES,
          "404": NOT_FOUND_RESPONSE,
          "409": EDIT_CONFLICT_RESPONSE,
        },
      },
    },
    {
      method: "post",
      path: `${base}/{id}/transition`,
      operation: {
        operationId: `transitionAdmin${pascal(resource.singular)}`,
        tags: ["Admin CMS: Curriculum"],
        summary: `Change a ${resource.singular}'s status`,
        description: TRANSITION_DESCRIPTION,
        parameters: [id],
        requestBody: jsonRequestBody(
          "ContentTransitionBody",
          "The target status. Whether the hop is legal from the row's current status is decided server-side.",
        ),
        responses: {
          "200": jsonResponse(
            `The ${resource.singular} at its new status.`,
            `${resource.itemSchema}Response`,
          ),
          "400": VALIDATION_RESPONSE,
          ...GUARD_RESPONSES,
          "404": NOT_FOUND_RESPONSE,
          "409": errorResponse(
            [
              'The hop is not in the matrix above. `error.details` carries `code: "INVALID_TRANSITION"`, the `from` and `to` that were refused, and `allowed` — the legal next states — so a client can refresh its buttons from the rejection instead of guessing.',
              "",
              "`409` rather than `400`: the request is well formed and the target status is a real one. What is wrong is the state the row happens to be in, which may not be wrong a moment later.",
              "",
              'Publishing a lesson can be refused in two more ways. `code: "EXPLAINER_REQUIRED"` — the lesson has no explainer, or its stored one no longer parses; a lesson is published with 3–6 cards (spec 44). `code: "UNREGISTERED_ASSET"` — an explainer card links a URL that is not in the media library; `details.urls` lists them.',
            ].join("\n"),
            ["CONFLICT"],
          ),
        },
      },
    },
  ];

  if (resource.isOrderable) {
    docs.push({
      method: "patch",
      path: `${base}/reorder`,
      operation: {
        operationId: `reorderAdmin${pascal(resource.segment)}`,
        tags: ["Admin CMS: Curriculum"],
        summary: `Reorder ${resource.segment}`,
        description: REORDER_DESCRIPTION,
        requestBody: jsonRequestBody("ContentReorderBody"),
        responses: {
          "200": jsonResponse(
            "The ids in their persisted order — what the client settles its optimistic drag animation against.",
            "ReorderedIdsResponse",
          ),
          "400": errorResponse(
            "The body failed validation, **or** `orderedIds` was not exactly the sibling set, **or** `parentId` was missing where it is required. `error.details` distinguishes them: a Zod failure carries `formErrors`/`fieldErrors`, a set mismatch carries `missing`/`unknown`/`hasDuplicates`.",
            ["VALIDATION_FAILED"],
          ),
          ...GUARD_RESPONSES,
        },
      },
    });
  }

  return docs;
}

const STORY_BASE = "/api/admin/content/stories";

const STORY_ID_PARAM = pathParam("id", "The story's id.", {
  type: "string",
  format: "uuid",
});

const STORY_PURPOSE =
  "A story is written here or as a file loaded with `pnpm content:load`. Loading a file again with `--replace` overwrites what was edited here.";

const STORY_BODY_NOTES = [
  "`title`, `moral` and every page's `text` carry **both** locales. `coverAssetId` and `illustrationAssetId` are pictures already in the media library; `null` clears one.",
  "",
  "**`pages` is the whole book, in reading order**, 1 to 8 of them. A draft may be short, but publishing needs at least 6.",
  "",
  "`quiz` is the whole quiz asked after the last page, up to 5 questions in the quiz editor's format; an empty list removes it. A draft may have fewer than 3, but publishing needs 3 to 5 or none (`STORY_QUIZ_TOO_SHORT`). Publishing is also refused while a question links a picture or clip the media library does not hold (`UNREGISTERED_ASSET`).",
].join("\n");

const STORY_ROUTES: RouteDoc[] = [
  {
    method: "get",
    path: STORY_BASE,
    operation: {
      operationId: "listAdminStories",
      tags: ["Admin CMS: Curriculum"],
      summary: "List stories",
      description: [
        "Every story in every status, by title, without its pages.",
        "",
        STORY_PURPOSE,
      ].join("\n"),
      responses: {
        "200": jsonResponse("Every story.", "AdminStoryListResponse"),
        ...GUARD_RESPONSES,
      },
    },
  },
  {
    method: "post",
    path: STORY_BASE,
    operation: {
      operationId: "createAdminStory",
      tags: ["Admin CMS: Curriculum"],
      summary: "Create a story",
      description: [
        "Creates a story as **`draft`**. The body cannot carry `status`.",
        "",
        STORY_BODY_NOTES,
        "",
        STORY_PURPOSE,
      ].join("\n"),
      requestBody: jsonRequestBody("AdminStoryCreateBody"),
      responses: {
        "201": jsonResponse(
          "The created story, status `draft`.",
          "AdminStoryResponse",
        ),
        "400": VALIDATION_RESPONSE,
        ...GUARD_RESPONSES,
        "409": errorResponse(
          'The slug is already taken (`code: "DUPLICATE_SLUG"`).',
          ["CONFLICT"],
        ),
      },
    },
  },
  {
    method: "patch",
    path: `${STORY_BASE}/{id}`,
    operation: {
      operationId: "updateAdminStory",
      tags: ["Admin CMS: Curriculum"],
      summary: "Edit a story",
      description: [
        `Partial edit. ${AT_LEAST_ONE_FIELD}`,
        "",
        STORY_BODY_NOTES,
        "",
        "Send a page's `id` to keep it, and with it any narration, wherever it moves. A page without an `id` is new, and an existing page left out is **deleted**. Changing a page's text, the title or the moral removes that locale's narration of it, because the clip reads the old words; the file stays in the media library.",
        "",
        "The slug is fixed once created.",
        "",
        STORY_PURPOSE,
      ].join("\n"),
      parameters: [STORY_ID_PARAM],
      requestBody: jsonRequestBody("AdminStoryUpdateBody"),
      responses: {
        "200": jsonResponse("The updated story.", "AdminStoryResponse"),
        "400": VALIDATION_RESPONSE,
        ...GUARD_RESPONSES,
        "404": NOT_FOUND_RESPONSE,
        "409": errorResponse(
          'The story is `published` (`code: "EDIT_REQUIRES_UNPUBLISH"`). Move it to `draft` first.',
          ["CONFLICT"],
        ),
      },
    },
  },
  {
    method: "get",
    path: `${STORY_BASE}/{id}`,
    operation: {
      operationId: "getAdminStory",
      tags: ["Admin CMS: Curriculum"],
      summary: "Read one story",
      description: [
        "The whole story in both locales, whatever its status: what an admin reads before publishing it. A locale with no text answers an empty string.",
        "",
        STORY_PURPOSE,
      ].join("\n"),
      parameters: [STORY_ID_PARAM],
      responses: {
        "200": jsonResponse("The story.", "AdminStoryResponse"),
        "400": VALIDATION_RESPONSE,
        ...GUARD_RESPONSES,
        "404": NOT_FOUND_RESPONSE,
      },
    },
  },
  {
    method: "post",
    path: `${STORY_BASE}/{id}/transition`,
    operation: {
      operationId: "transitionAdminStory",
      tags: ["Admin CMS: Curriculum"],
      summary: "Change a story's status",
      description: TRANSITION_DESCRIPTION,
      parameters: [STORY_ID_PARAM],
      requestBody: jsonRequestBody("ContentTransitionBody"),
      responses: {
        "200": jsonResponse(
          "The story at its new status.",
          "AdminStoryResponse",
        ),
        "400": VALIDATION_RESPONSE,
        ...GUARD_RESPONSES,
        "404": NOT_FOUND_RESPONSE,
        "409": errorResponse(
          'The hop is not in the matrix above (`code: "INVALID_TRANSITION"`, with `from`, `to` and `allowed`), the story has fewer than 6 pages (`code: "STORY_TOO_SHORT"`), its quiz has 1 or 2 questions (`code: "STORY_QUIZ_TOO_SHORT"`, with `questionCount`), or a quiz question links a file the media library does not hold (`code: "UNREGISTERED_ASSET"`, with `urls`).',
          ["CONFLICT"],
        ),
      },
    },
  },
];

export const ADMIN_CONTENT_ROUTES: RouteDoc[] = [
  ...RESOURCES.flatMap(docsFor),
  ...STORY_ROUTES,
];
