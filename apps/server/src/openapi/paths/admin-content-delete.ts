import type { DeletableContentResourceName } from "@kidlearn/types";
import {
  ADMIN_UNAUTHORIZED_RESPONSE,
  errorResponse,
  INTERNAL_RESPONSE,
  jsonResponse,
  VALIDATION_RESPONSE,
} from "../components.js";
import { pathParam, type RouteDoc } from "../route-doc.js";

const RESPONSES = {
  "400": VALIDATION_RESPONSE,
  "401": ADMIN_UNAUTHORIZED_RESPONSE,
  "403": errorResponse("Authenticated, but not an administrator.", [
    "FORBIDDEN",
  ]),
  "404": errorResponse("No row with that id.", ["NOT_FOUND"]),
  "500": INTERNAL_RESPONSE,
};

type DeletableDoc = {
  segment: DeletableContentResourceName;
  singular: string;
  tag: "Admin CMS: Curriculum" | "Admin CMS: Editors";
  takes: string;
};

const LESSON_TAKES =
  "its quiz, its activity unless another lesson uses it, and children's progress and quiz answers on it";

const DELETABLE: DeletableDoc[] = [
  {
    segment: "subjects",
    singular: "subject",
    tag: "Admin CMS: Curriculum",
    takes: `every topic and lesson inside it, and with each lesson ${LESSON_TAKES}`,
  },
  {
    segment: "topics",
    singular: "topic",
    tag: "Admin CMS: Curriculum",
    takes: `every lesson inside it, and with each lesson ${LESSON_TAKES}`,
  },
  {
    segment: "lessons",
    singular: "lesson",
    tag: "Admin CMS: Curriculum",
    takes: LESSON_TAKES,
  },
  {
    segment: "stories",
    singular: "story",
    tag: "Admin CMS: Curriculum",
    takes: "its pages",
  },
  {
    segment: "quizzes",
    singular: "quiz",
    tag: "Admin CMS: Editors",
    takes:
      "its questions and children's answers to them. The lesson that used it stays, without a quiz step",
  },
  {
    segment: "activities",
    singular: "activity",
    tag: "Admin CMS: Editors",
    takes:
      "nothing else. Any lesson that used it stays, without an activity step",
  },
  {
    segment: "badges",
    singular: "badge",
    tag: "Admin CMS: Editors",
    takes: "the badge from every child who earned it",
  },
];

function docsFor({ segment, singular, tag, takes }: DeletableDoc): RouteDoc[] {
  const idName = segment === "quizzes" ? "quizId" : "id";
  const path = `/api/admin/content/${segment}/{${idName}}`;
  const parameters = [
    pathParam(idName, `The ${singular}'s id.`, {
      type: "string",
      format: "uuid",
    }),
  ];
  const name = singular.charAt(0).toUpperCase() + singular.slice(1);

  return [
    {
      method: "get",
      path: `${path}/delete-impact`,
      operation: {
        operationId: `getAdmin${name}DeleteImpact`,
        tags: [tag],
        summary: `Read what deleting a ${singular} would remove`,
        description:
          "What the CMS states in its confirmation before the delete: how many topics and lessons go with the row, and how many children lose progress, quiz answers or an earned badge. A read; it changes nothing.",
        parameters,
        responses: {
          "200": jsonResponse(
            "What the delete would remove.",
            "DeleteImpactResponse",
          ),
          ...RESPONSES,
        },
      },
    },
    {
      method: "delete",
      path,
      operation: {
        operationId: `deleteAdmin${name}`,
        tags: [tag],
        summary: `Delete a ${singular} permanently`,
        description: [
          `**This cannot be undone.** It works in either status, and also removes ${takes}.`,
          "",
          "Stars and coins children already earned stay. To hide something without losing anything, move it back to `draft` instead.",
        ].join("\n"),
        parameters,
        responses: {
          "200": jsonResponse("The deleted id.", "ContentDeletedResponse"),
          ...RESPONSES,
        },
      },
    },
  ];
}

export const ADMIN_CONTENT_DELETE_ROUTES: RouteDoc[] =
  DELETABLE.flatMap(docsFor);
