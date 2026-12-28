/**
 * `/api/admin/ai` HTTP surface. Stubs `config/prisma.js` under the recorded exception in `general.md §5`:
 *  1. State, not answers: one `admins` array behind the guard; generator services are mocked at their own
 *     boundary (what they write is asserted in the generator suites).
 *  2. Assert the query: an unauthenticated or non-admin request must not reach the generator, so the service is
 *     asserted never called. The daily cap's stubbed `count` applies `type.in` to a jobs array, so a full audio
 *     bucket is expressed as audio rows.
 *  3. `include` gates: not applicable, nothing here reads content.
 *  4. Not provable: that generated content is invisible to a child is the student API's `status: "published"`
 *     filter (content.routes.test.ts, stories.routes.test.ts) and the `draft` default (generator suites). The
 *     quiz route's 409 is asserted only to survive the HTTP boundary with `details.code` intact.
 */

import {
  AiCapabilitiesResponseSchema,
  BatchGenerationRefResponseSchema,
  GenerationJobRefResponseSchema,
} from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../../config/env.js";
import { assertContract } from "../../../openapi/assert-contract.js";
import request from "../../../shared/testing/request.js";

const BASE = "/api/admin/ai";
const PATH = `${BASE}/generate/lesson`;
const STORY_PATH = `${BASE}/generate/story`;
const QUIZ_PATH = `${BASE}/generate/quiz`;
const NARRATION_PATH = `${BASE}/generate/narration`;
const ILLUSTRATIONS_PATH = `${BASE}/generate/illustrations`;
const OPERATION = "POST /api/admin/ai/generate/lesson";
const STORY_OPERATION = "POST /api/admin/ai/generate/story";
const QUIZ_OPERATION = "POST /api/admin/ai/generate/quiz";
const NARRATION_OPERATION = "POST /api/admin/ai/generate/narration";
const ILLUSTRATIONS_OPERATION = "POST /api/admin/ai/generate/illustrations";

const ADMIN_USER_ID = "user_admin_1";
const PARENT_USER_ID = "user_parent_1";

const TOPIC_ID = "11111111-1111-4111-8111-111111111111";
const LESSON_ID = "55555555-5555-4555-8555-555555555555";
const SUBJECT_ID = "22222222-2222-4222-8222-222222222222";
const WORLD_ID = "33333333-3333-4333-8333-333333333333";
const STORY_ID = "66666666-6666-4666-8666-666666666666";
const QUIZ_ID = "77777777-7777-4777-8777-777777777777";

const store = vi.hoisted(() => ({
  admins: [] as Array<Record<string, unknown> & { authUserId: string | null }>,
  jobs: [] as Array<{ type: string; createdAt: Date }>,
}));

const db = vi.hoisted(() => ({ adminFindUnique: vi.fn() }));
const service = vi.hoisted(() => ({
  generateLesson: vi.fn(),
  generateStory: vi.fn(),
  generateQuiz: vi.fn(),
  generateNarrationBatch: vi.fn(),
  generateIllustrationBatch: vi.fn(),
}));

vi.mock("./generators/lesson.js", () => ({
  generateLesson: service.generateLesson,
}));

vi.mock("./generators/story.js", () => ({
  generateStory: service.generateStory,
}));

vi.mock("./generators/quiz.js", () => ({
  generateQuiz: service.generateQuiz,
}));

vi.mock("./generators/narration.js", () => ({
  generateNarrationBatch: service.generateNarrationBatch,
}));

vi.mock("./generators/illustration.js", () => ({
  generateIllustrationBatch: service.generateIllustrationBatch,
}));

vi.mock("../../../config/prisma.js", () => ({
  prisma: {
    adminUser: { findUnique: db.adminFindUnique },
    // A stray parent-provisioning read fails loudly: no admin route may create a Parent row.
    parent: { findUnique: vi.fn(), upsert: vi.fn() },
    account: { findFirst: vi.fn() },
    aIGenerationJob: {
      count: async ({
        where,
      }: {
        where: { type: { in: string[] }; createdAt: { gte: Date } };
      }) =>
        store.jobs.filter(
          (job) =>
            where.type.in.includes(job.type) &&
            job.createdAt.getTime() >= where.createdAt.gte.getTime(),
        ).length,
    },
  },
}));

const { app } = await import("../../../app.js");
const { auth } = await import("../../../config/auth.js");

function mockSession(userId: string) {
  // Only the fields the guards read are supplied; the deep better-auth return type is narrowed here.
  vi.spyOn(auth.api, "getSession").mockResolvedValue({
    user: { id: userId, email: "someone@example.com", name: "Someone" },
    session: { id: `session_${userId}`, userId, createdAt: new Date() },
  } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>);
}

function body(overrides: Record<string, unknown> = {}) {
  return {
    gradeLevel: "CLASS_1",
    subjectId: SUBJECT_ID,
    topicId: TOPIC_ID,
    lessonFocus: "The letter A",
    languages: ["en", "bn"],
    ...overrides,
  };
}

function storyBody(overrides: Record<string, unknown> = {}) {
  return {
    gradeLevels: ["CLASS_2", "CLASS_1"],
    theme: "Sharing with friends",
    worldId: WORLD_ID,
    languages: ["en", "bn"],
    ...overrides,
  };
}

function quizBody(overrides: Record<string, unknown> = {}) {
  return {
    lessonId: LESSON_ID,
    count: 6,
    languages: ["en", "bn"],
    ...overrides,
  };
}

function fillBucket(type: string, count: number): void {
  for (let index = 0; index < count; index += 1) {
    store.jobs.push({ type, createdAt: new Date() });
  }
}

function narrationBody(overrides: Record<string, unknown> = {}) {
  return { entity: "lesson", id: LESSON_ID, ...overrides };
}

function illustrationsBody(overrides: Record<string, unknown> = {}) {
  return { storyId: STORY_ID, ...overrides };
}

const ADMIN_ID = "44444444-4444-4444-8444-444444444444";
// FR-AI-08: the routes name the requesting admin, so the job row can record who asked.
const REQUESTED_BY = { requestedById: ADMIN_ID };

beforeEach(() => {
  store.jobs = [];
  store.admins = [
    {
      id: ADMIN_ID,
      email: "reviewer@kidlearn.test",
      name: "Reviewer One",
      role: "admin",
      authUserId: ADMIN_USER_ID,
    },
  ];
  db.adminFindUnique.mockReset();
  db.adminFindUnique.mockImplementation(
    async ({ where }: { where: { authUserId?: string } }) =>
      store.admins.find((row) => row.authUserId === where.authUserId) ?? null,
  );
  for (const generate of [
    service.generateLesson,
    service.generateStory,
    service.generateQuiz,
  ]) {
    generate.mockReset();
    generate.mockResolvedValue({ jobId: "job-1", status: "awaiting_review" });
  }
  for (const batch of [
    service.generateNarrationBatch,
    service.generateIllustrationBatch,
  ]) {
    batch.mockReset();
    batch.mockResolvedValue({
      jobIds: ["job-1", "job-2"],
      skipped: 1,
      failed: 0,
    });
  }
  mockSession(ADMIN_USER_ID);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// requireAdmin guards the parent router, but a route mounted in the wrong place would break that,
// so each generator is checked in its own right.
const GUARDED: Array<{
  path: string;
  send: () => Record<string, unknown>;
  generate: () => unknown;
}> = [
  { path: PATH, send: body, generate: () => service.generateLesson },
  { path: STORY_PATH, send: storyBody, generate: () => service.generateStory },
  { path: QUIZ_PATH, send: quizBody, generate: () => service.generateQuiz },
  {
    path: NARRATION_PATH,
    send: narrationBody,
    generate: () => service.generateNarrationBatch,
  },
  {
    path: ILLUSTRATIONS_PATH,
    send: illustrationsBody,
    generate: () => service.generateIllustrationBatch,
  },
];

describe("the admin guard", () => {
  for (const route of GUARDED) {
    it(`401s an unauthenticated POST ${route.path}, without reaching the generator`, async () => {
      vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

      const res = await request(app).post(route.path).send(route.send());

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(route.generate()).not.toHaveBeenCalled();
    });

    it(`403s a signed-in parent on POST ${route.path}, without reaching the generator`, async () => {
      // A Google sign-in never writes an AdminUser row; that absence is the authorisation check.
      mockSession(PARENT_USER_ID);

      const res = await request(app).post(route.path).send(route.send());

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
      expect(route.generate()).not.toHaveBeenCalled();
    });
  }
});

describe("POST /api/admin/ai/generate/lesson", () => {
  it("202s with the job reference for an admin", async () => {
    const res = await request(app).post(PATH).send(body());

    expect(res.status).toBe(202);
    assertContract(GenerationJobRefResponseSchema, res.body, OPERATION);
    expect(res.body.data).toEqual({
      jobId: "job-1",
      status: "awaiting_review",
    });
  });

  it("202s with a failed job rather than an error status", async () => {
    // A generation that produced no valid output is not a broken request: the job row holds both attempts,
    // so the caller branches on `status`.
    service.generateLesson.mockResolvedValue({
      jobId: "job-2",
      status: "failed",
    });

    const res = await request(app).post(PATH).send(body());

    expect(res.status).toBe(202);
    assertContract(GenerationJobRefResponseSchema, res.body, OPERATION);
    expect(res.body.data.status).toBe("failed");
  });

  it("passes the admin's parameters through unchanged", async () => {
    await request(app)
      .post(PATH)
      .send(body({ worldId: WORLD_ID }));

    expect(service.generateLesson).toHaveBeenCalledWith(
      {
        gradeLevel: "CLASS_1",
        subjectId: SUBJECT_ID,
        topicId: TOPIC_ID,
        worldId: WORLD_ID,
        lessonFocus: "The letter A",
        languages: ["en", "bn"],
      },
      REQUESTED_BY,
    );
  });

  it("400s on an unknown grade", async () => {
    const res = await request(app)
      .post(PATH)
      .send(body({ gradeLevel: "KG3" }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(service.generateLesson).not.toHaveBeenCalled();
  });

  it("400s on an empty language list", async () => {
    const res = await request(app)
      .post(PATH)
      .send(body({ languages: [] }));

    expect(res.status).toBe(400);
    expect(service.generateLesson).not.toHaveBeenCalled();
  });

  it("rejects a lesson asked for in one language, since its cards hold both", async () => {
    const res = await request(app)
      .post(PATH)
      .set("Cookie", "session=admin")
      .send(body({ languages: ["en"] }));

    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain("send en and bn");
  });

  it("400s on a repeated language", async () => {
    // A repeat asks for the same script twice, making the schema's locale keys ambiguous.
    const res = await request(app)
      .post(PATH)
      .send(body({ languages: ["en", "en"] }));

    expect(res.status).toBe(400);
    expect(service.generateLesson).not.toHaveBeenCalled();
  });

  it("400s on a status the caller tried to smuggle in", async () => {
    // `.strict()` keeps generated content out of `published`: no body key may name a status (FR-AI-07).
    const res = await request(app)
      .post(PATH)
      .send({ ...body(), status: "published" });

    expect(res.status).toBe(400);
    expect(service.generateLesson).not.toHaveBeenCalled();
  });

  it("400s on a lesson focus too short to prompt from", async () => {
    const res = await request(app)
      .post(PATH)
      .send(body({ lessonFocus: "A" }));

    expect(res.status).toBe(400);
    expect(service.generateLesson).not.toHaveBeenCalled();
  });

  it("surfaces the generator's 409 for a topic outside the named subject", async () => {
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateLesson.mockRejectedValue(
      ApiError.conflict("That topic does not belong to that subject"),
    );

    const res = await request(app).post(PATH).send(body());

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it("surfaces the generator's 404 for an unknown topic", async () => {
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateLesson.mockRejectedValue(
      ApiError.notFound("No such topic"),
    );

    const res = await request(app).post(PATH).send(body());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/admin/ai/generate/story", () => {
  it("202s with the job reference for an admin", async () => {
    const res = await request(app).post(STORY_PATH).send(storyBody());

    expect(res.status).toBe(202);
    assertContract(GenerationJobRefResponseSchema, res.body, STORY_OPERATION);
    expect(res.body.data).toEqual({
      jobId: "job-1",
      status: "awaiting_review",
    });
  });

  it("202s with a failed job rather than an error status", async () => {
    service.generateStory.mockResolvedValue({
      jobId: "job-3",
      status: "failed",
    });

    const res = await request(app).post(STORY_PATH).send(storyBody());

    expect(res.status).toBe(202);
    assertContract(GenerationJobRefResponseSchema, res.body, STORY_OPERATION);
    expect(res.body.data.status).toBe("failed");
  });

  it("passes the admin's parameters through unchanged", async () => {
    await request(app)
      .post(STORY_PATH)
      .send(storyBody({ pageCount: 6 }));

    expect(service.generateStory).toHaveBeenCalledWith(
      {
        gradeLevels: ["CLASS_2", "CLASS_1"],
        theme: "Sharing with friends",
        worldId: WORLD_ID,
        languages: ["en", "bn"],
        pageCount: 6,
      },
      REQUESTED_BY,
    );
  });

  it("400s on a page count outside the 6–8 range a young child sits through", async () => {
    const res = await request(app)
      .post(STORY_PATH)
      .send(storyBody({ pageCount: 12 }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(service.generateStory).not.toHaveBeenCalled();
  });

  it("400s on an empty grade level list", async () => {
    const res = await request(app)
      .post(STORY_PATH)
      .send(storyBody({ gradeLevels: [] }));

    expect(res.status).toBe(400);
    expect(service.generateStory).not.toHaveBeenCalled();
  });

  it("400s on a repeated grade level", async () => {
    const res = await request(app)
      .post(STORY_PATH)
      .send(storyBody({ gradeLevels: ["CLASS_1", "CLASS_1"] }));

    expect(res.status).toBe(400);
    expect(service.generateStory).not.toHaveBeenCalled();
  });

  it("400s on a theme too short to prompt from", async () => {
    const res = await request(app)
      .post(STORY_PATH)
      .send(storyBody({ theme: "A" }));

    expect(res.status).toBe(400);
    expect(service.generateStory).not.toHaveBeenCalled();
  });

  it("400s on a status the caller tried to smuggle in", async () => {
    // `.strict()` keeps generated content out of `published`: no body key may name a status (FR-AI-07).
    const res = await request(app)
      .post(STORY_PATH)
      .send({ ...storyBody(), status: "published" });

    expect(res.status).toBe(400);
    expect(service.generateStory).not.toHaveBeenCalled();
  });

  it("surfaces the generator's 404 for an unknown world", async () => {
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateStory.mockRejectedValue(ApiError.notFound("No such world"));

    const res = await request(app).post(STORY_PATH).send(storyBody());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/admin/ai/generate/quiz", () => {
  it("202s with the job reference for an admin", async () => {
    const res = await request(app).post(QUIZ_PATH).send(quizBody());

    expect(res.status).toBe(202);
    assertContract(GenerationJobRefResponseSchema, res.body, QUIZ_OPERATION);
    expect(res.body.data).toEqual({
      jobId: "job-1",
      status: "awaiting_review",
    });
  });

  it("defaults the count in the service rather than the body", async () => {
    // The default lives next to the prompt that states it, so the body may omit it.
    await request(app)
      .post(QUIZ_PATH)
      .send({
        lessonId: LESSON_ID,
        languages: ["en"],
      });

    expect(service.generateQuiz).toHaveBeenCalledWith(
      {
        lessonId: LESSON_ID,
        languages: ["en"],
      },
      REQUESTED_BY,
    );
  });

  it.each([4, 13])(
    "400s on a count of %i, outside the 5–12 a quiz pool holds (spec 48)",
    async (count) => {
      const res = await request(app).post(QUIZ_PATH).send(quizBody({ count }));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_FAILED");
      expect(service.generateQuiz).not.toHaveBeenCalled();
    },
  );

  it.each([5, 12])(
    "accepts a count of %i, at the edge of 5–12",
    async (count) => {
      await request(app).post(QUIZ_PATH).send(quizBody({ count }));

      expect(service.generateQuiz).toHaveBeenCalledWith(
        expect.objectContaining({ count }),
        REQUESTED_BY,
      );
    },
  );

  it("400s on a grade level, which comes from the lesson and not the caller", async () => {
    // A body naming a grade could ask for questions pitched at an age the lesson was not written for.
    const res = await request(app)
      .post(QUIZ_PATH)
      .send({ ...quizBody(), gradeLevel: "CLASS_2" });

    expect(res.status).toBe(400);
    expect(service.generateQuiz).not.toHaveBeenCalled();
  });

  it("400s on a lesson id that is not a uuid", async () => {
    const res = await request(app)
      .post(QUIZ_PATH)
      .send(quizBody({ lessonId: "the-letter-a" }));

    expect(res.status).toBe(400);
    expect(service.generateQuiz).not.toHaveBeenCalled();
  });

  it("surfaces the generator's 409 for a published quiz, with its code intact", async () => {
    // The client branches on `details.code` to tell this from other conflicts on the same status.
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateQuiz.mockRejectedValue(
      ApiError.conflict(
        "Unpublish the lesson's quiz before generating questions",
        {
          code: "QUIZ_PUBLISHED",
        },
      ),
    );

    const res = await request(app).post(QUIZ_PATH).send(quizBody());

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
    expect(res.body.error.details).toEqual({ code: "QUIZ_PUBLISHED" });
  });

  it("surfaces the generator's 404 for an unknown lesson", async () => {
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateQuiz.mockRejectedValue(ApiError.notFound("No such lesson"));

    const res = await request(app).post(QUIZ_PATH).send(quizBody());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/admin/ai/generate/narration", () => {
  it("202s with the batch reference for an admin", async () => {
    const res = await request(app).post(NARRATION_PATH).send(narrationBody());

    expect(res.status).toBe(202);
    assertContract(
      BatchGenerationRefResponseSchema,
      res.body,
      NARRATION_OPERATION,
    );
    expect(res.body.data).toEqual({
      jobIds: ["job-1", "job-2"],
      skipped: 1,
      failed: 0,
    });
  });

  it("202s with no jobs at all when everything already has audio", async () => {
    // Re-running on finished work is ordinary, not an error; `skipped` says so.
    service.generateNarrationBatch.mockResolvedValue({
      jobIds: [],
      skipped: 4,
      failed: 0,
    });

    const res = await request(app).post(NARRATION_PATH).send(narrationBody());

    expect(res.status).toBe(202);
    assertContract(
      BatchGenerationRefResponseSchema,
      res.body,
      NARRATION_OPERATION,
    );
    expect(res.body.data).toEqual({ jobIds: [], skipped: 4, failed: 0 });
  });

  it("passes the entity and id through unchanged", async () => {
    await request(app)
      .post(NARRATION_PATH)
      .send(narrationBody({ entity: "quiz", id: QUIZ_ID }));

    expect(service.generateNarrationBatch).toHaveBeenCalledWith(
      { entity: "quiz", id: QUIZ_ID },
      REQUESTED_BY,
    );
  });

  it("400s on an entity that is not a lesson, story or quiz", async () => {
    const res = await request(app)
      .post(NARRATION_PATH)
      .send(narrationBody({ entity: "activity" }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(service.generateNarrationBatch).not.toHaveBeenCalled();
  });

  it("400s on a language the caller tried to choose", async () => {
    // Locales are computed from text without audio; a body naming one could re-record a clip or ask for Bangla
    // on a page with no Bangla text.
    const res = await request(app)
      .post(NARRATION_PATH)
      .send({ ...narrationBody(), language: "bn" });

    expect(res.status).toBe(400);
    expect(service.generateNarrationBatch).not.toHaveBeenCalled();
  });

  it("400s on an id that is not a uuid", async () => {
    const res = await request(app)
      .post(NARRATION_PATH)
      .send(narrationBody({ id: "the-letter-a" }));

    expect(res.status).toBe(400);
    expect(service.generateNarrationBatch).not.toHaveBeenCalled();
  });

  it("surfaces the generator's 404 for an unknown lesson", async () => {
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateNarrationBatch.mockRejectedValue(
      ApiError.notFound("No such lesson"),
    );

    const res = await request(app).post(NARRATION_PATH).send(narrationBody());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("POST /api/admin/ai/generate/illustrations", () => {
  it("202s with the batch reference for an admin", async () => {
    const res = await request(app)
      .post(ILLUSTRATIONS_PATH)
      .send(illustrationsBody());

    expect(res.status).toBe(202);
    assertContract(
      BatchGenerationRefResponseSchema,
      res.body,
      ILLUSTRATIONS_OPERATION,
    );
    expect(res.body.data.jobIds).toEqual(["job-1", "job-2"]);
  });

  it("passes the story id through unchanged", async () => {
    await request(app).post(ILLUSTRATIONS_PATH).send(illustrationsBody());

    expect(service.generateIllustrationBatch).toHaveBeenCalledWith(
      { storyId: STORY_ID },
      REQUESTED_BY,
    );
  });

  it("400s on a prompt the caller tried to supply", async () => {
    // A caller-supplied prompt could draw a picture no character sheet was applied to (FR-AI-09).
    const res = await request(app)
      .post(ILLUSTRATIONS_PATH)
      .send({ ...illustrationsBody(), prompt: "a rabbit, any rabbit" });

    expect(res.status).toBe(400);
    expect(service.generateIllustrationBatch).not.toHaveBeenCalled();
  });

  it("surfaces the generator's 404 for an unknown story", async () => {
    const { ApiError } = await import("../../../shared/errors/errors.js");
    service.generateIllustrationBatch.mockRejectedValue(
      ApiError.notFound("No such story"),
    );

    const res = await request(app)
      .post(ILLUSTRATIONS_PATH)
      .send(illustrationsBody());

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

describe("the daily generation caps", () => {
  it("429s the text generators once the text bucket is full", async () => {
    fillBucket("lesson", env.AI_TEXT_JOBS_PER_DAY);

    const res = await request(app).post(PATH).send(body());

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("RATE_LIMITED");
    expect(service.generateLesson).not.toHaveBeenCalled();
  });

  it("shares one text bucket across lesson, story and quiz", async () => {
    // Three job types, one ceiling: they cost about the same per call, so story writing counts against the lesson budget.
    fillBucket("story", env.AI_TEXT_JOBS_PER_DAY);

    for (const [path, send] of [
      [PATH, body],
      [STORY_PATH, storyBody],
      [QUIZ_PATH, quizBody],
    ] as const) {
      const res = await request(app).post(path).send(send());
      expect(res.status).toBe(429);
    }
  });

  it("429s narration once the audio bucket is full", async () => {
    fillBucket("audio", env.AI_AUDIO_JOBS_PER_DAY);

    const res = await request(app).post(NARRATION_PATH).send(narrationBody());

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("RATE_LIMITED");
    expect(service.generateNarrationBatch).not.toHaveBeenCalled();
  });

  it("429s illustrations once the image bucket is full", async () => {
    fillBucket("image", env.AI_IMAGE_JOBS_PER_DAY);

    const res = await request(app)
      .post(ILLUSTRATIONS_PATH)
      .send(illustrationsBody());

    expect(res.status).toBe(429);
    expect(service.generateIllustrationBatch).not.toHaveBeenCalled();
  });

  it("does not let a full audio bucket block a lesson generation", async () => {
    // Independent ceilings: a morning of narration must not stop a lesson in the afternoon.
    fillBucket("audio", env.AI_AUDIO_JOBS_PER_DAY);
    fillBucket("image", env.AI_IMAGE_JOBS_PER_DAY);

    const res = await request(app).post(PATH).send(body());

    expect(res.status).toBe(202);
    expect(service.generateLesson).toHaveBeenCalled();
  });

  it("reports the arithmetic in details so the CMS can say what is left", async () => {
    fillBucket("audio", env.AI_AUDIO_JOBS_PER_DAY);

    const res = await request(app).post(NARRATION_PATH).send(narrationBody());

    expect(res.body.error.details).toEqual({
      bucket: "audio",
      cap: env.AI_AUDIO_JOBS_PER_DAY,
      used: env.AI_AUDIO_JOBS_PER_DAY,
      pending: 1,
    });
  });

  it("refuses before validation runs, so a full bucket bills nothing", async () => {
    // The guard sits ahead of the body schema: a request that would 400 still gets the 429, as there is no
    // budget to spend finding out what was wrong.
    fillBucket("audio", env.AI_AUDIO_JOBS_PER_DAY);

    const res = await request(app)
      .post(NARRATION_PATH)
      .send(narrationBody({ entity: "activity" }));

    expect(res.status).toBe(429);
  });
});

describe("GET /api/admin/ai/capabilities", () => {
  it("reports every task Gemini serves as configured when only its key is set", async () => {
    const res = await request(app).get(`${BASE}/capabilities`);

    expect(res.status).toBe(200);
    assertContract(
      AiCapabilitiesResponseSchema,
      res.body,
      "GET /api/admin/ai/capabilities",
    );
    expect(res.body.data).toMatchObject({
      // vitest.setup.ts sets no Anthropic or OpenAI key, so every route falls through to Gemini.
      text: { lesson: true, story: true, quiz: true },
      image: true,
      narration: true,
      providers: [
        { id: "anthropic", configured: false },
        { id: "gemini", configured: true },
        { id: "google_tts", configured: true },
        { id: "openai", configured: false },
      ],
      // `vitest.setup.ts` turns MCP on; the URL defaults from BETTER_AUTH_URL.
      mcp: { enabled: true, oauth: false, url: "http://localhost:4000/mcp" },
    });
  });

  it("is admin-only", async () => {
    mockSession(PARENT_USER_ID);

    const res = await request(app).get(`${BASE}/capabilities`);

    expect(res.status).toBe(403);
  });
});
