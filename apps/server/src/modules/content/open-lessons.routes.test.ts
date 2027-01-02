/**
 * Stubs the service: which lessons are open is proved against Postgres in `open-lessons.service.db.test.ts`. What is
 * proved here is that the routes need no session, read `lang`, and keep the contract.
 */
import {
  LessonDetailResponseSchema,
  OpenLessonListResponseSchema,
  validExplainer,
} from "@kidlearn/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { assertContract } from "../../openapi/assert-contract.js";
import { ApiError } from "../../shared/errors/errors.js";
import request from "../../shared/testing/request.js";

const service = vi.hoisted(() => ({
  cachedOpenLessons: vi.fn(),
  getOpenLesson: vi.fn(),
}));
vi.mock("./open-lessons.service.js", () => service);

const { app } = await import("../../app.js");

const LESSON_ID = "33333333-3333-4333-8333-333333333333";
const SUBJECT = {
  id: "subject_1",
  slug: "mathematics",
  name: "Mathematics",
  sortOrder: 0,
  palette: { primary: "#E65100" },
  icon: "numbers",
  mascot: null,
};

describe("/api/open-lessons", () => {
  beforeEach(() => {
    service.cachedOpenLessons.mockReset().mockResolvedValue([
      {
        gradeLevel: "CLASS_1",
        subjects: [
          {
            ...SUBJECT,
            lessons: [
              {
                id: LESSON_ID,
                title: "More and less",
                thumbnail: null,
                thumbnailEmoji: "🥭",
              },
            ],
          },
        ],
      },
    ]);
    service.getOpenLesson.mockReset().mockResolvedValue({
      id: LESSON_ID,
      slug: "more-and-less",
      title: "More and less",
      subject: SUBJECT,
      locale: "en",
      introScript: "Hello!",
      introAudioUrl: null,
      assetFallbacks: { introAudioUrl: false },
      explainer: validExplainer,
      activity: null,
      quiz: null,
      progress: null,
    });
  });

  it("lists the open lessons with no session", async () => {
    const response = await request(app).get("/api/open-lessons?lang=bn");

    expect(response.status).toBe(200);
    assertContract(
      OpenLessonListResponseSchema,
      response.body,
      "GET /api/open-lessons",
    );
    expect(service.cachedOpenLessons).toHaveBeenCalledWith("bn");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("serves one open lesson with no session, in English unless asked", async () => {
    const response = await request(app).get(`/api/open-lessons/${LESSON_ID}`);

    expect(response.status).toBe(200);
    assertContract(
      LessonDetailResponseSchema,
      response.body,
      "GET /api/open-lessons/{id}",
    );
    expect(service.getOpenLesson).toHaveBeenCalledWith(
      LESSON_ID,
      "en",
      expect.anything(),
    );
  });

  it("passes on the refusal of a lesson that is not open", async () => {
    service.getOpenLesson.mockRejectedValue(
      ApiError.notFound("Lesson not found"),
    );

    const response = await request(app).get(`/api/open-lessons/${LESSON_ID}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it.each(["/api/open-lessons/nope", "/api/open-lessons?lang=fr"])(
    "answers 400 to %s",
    async (path) => {
      expect((await request(app).get(path)).status).toBe(400);
    },
  );
});
