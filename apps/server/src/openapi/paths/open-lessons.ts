import { LOCALES } from "@kidlearn/types";
import {
  errorResponse,
  INTERNAL_RESPONSE,
  jsonResponse,
  VALIDATION_RESPONSE,
} from "../components.js";
import { pathParam, queryParam, type RouteDoc } from "../route-doc.js";

const LANG_PARAM = {
  ...queryParam("lang", "The language of the text. Defaults to `en`.", {
    type: "string",
    enum: [...LOCALES],
    default: "en",
  }),
  required: false,
};

export const OPEN_LESSONS_ROUTES: RouteDoc[] = [
  {
    method: "get",
    path: "/api/open-lessons",
    operation: {
      operationId: "listOpenLessons",
      tags: ["Open Lessons"],
      security: [],
      summary: "List the lessons a visitor may play without an account",
      description: [
        "For every class, its published subjects in order, each with its first two published lessons (FR-SITE-06). The same published and class gates apply as for a signed-in child.",
        "",
        "A subject with nothing published for a class is listed with an empty `lessons`, so a client can say it is coming.",
      ].join("\n"),
      parameters: [LANG_PARAM],
      responses: {
        "200": jsonResponse(
          "One entry per class, Class 1 first.",
          "OpenLessonListResponse",
        ),
        "400": VALIDATION_RESPONSE,
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/open-lessons/{id}",
    operation: {
      operationId: "getOpenLesson",
      tags: ["Open Lessons"],
      security: [],
      summary: "Get one open lesson, ready to play",
      description:
        "The same payload a signed-in child gets. Its quiz is the mix a child new to the subject is served, identical for every visitor and stored for none.",
      parameters: [
        pathParam("id", "The lesson id. Must be a uuid.", {
          type: "string",
          format: "uuid",
        }),
        LANG_PARAM,
      ],
      responses: {
        "200": jsonResponse("The lesson.", "LessonDetailResponse"),
        "400": VALIDATION_RESPONSE,
        "404": errorResponse(
          "No such lesson, or it is not published, or it is not one of the open ones. All three are the same `404`, so a closed or draft lesson cannot be discovered by probing.",
          ["NOT_FOUND"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
];
