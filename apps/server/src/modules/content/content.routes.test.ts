/**
 * Stubs `config/prisma.js` under the general.md §5 stub exception: `where`
 * clauses are asserted directly (rule 2) and related-row status gates on the
 * response body (rule 3).
 */
import type { ChildProfile, Parent } from "@kidlearn/db";
import {
  LessonDetailResponseSchema,
  LessonListResponseSchema,
  SubjectListResponseSchema,
  TopicListResponseSchema,
  validDragDrop,
  validDragDropTextOnly,
  validExplainer,
  validMcq,
  validMcqWithoutAudio,
  validPictureSelect,
  WorldLessonsResponseSchema,
  WorldListResponseSchema,
} from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertContract } from "../../openapi/assert-contract.js";
import request from "../../shared/testing/request.js";

const db = vi.hoisted(() => ({
  parentFindUnique: vi.fn(),
  parentUpsert: vi.fn(),
  accountFindFirst: vi.fn(),
  childFindFirst: vi.fn(),
  worldFindMany: vi.fn(),
  worldFindFirst: vi.fn(),
  subjectFindMany: vi.fn(),
  subjectFindFirst: vi.fn(),
  topicFindMany: vi.fn(),
  topicFindFirst: vi.fn(),
  lessonFindMany: vi.fn(),
  lessonFindFirst: vi.fn(),
  storyFindFirst: vi.fn(),
  sessionEventFindMany: vi.fn(),
  lessonProgressFindUnique: vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    parent: { findUnique: db.parentFindUnique, upsert: db.parentUpsert },
    account: { findFirst: db.accountFindFirst },
    childProfile: { findFirst: db.childFindFirst },
    world: { findMany: db.worldFindMany, findFirst: db.worldFindFirst },
    subject: { findMany: db.subjectFindMany, findFirst: db.subjectFindFirst },
    topic: { findMany: db.topicFindMany, findFirst: db.topicFindFirst },
    lesson: { findMany: db.lessonFindMany, findFirst: db.lessonFindFirst },
    story: { findFirst: db.storyFindFirst },
    sessionEvent: { findMany: db.sessionEventFindMany },
    lessonProgress: { findUnique: db.lessonProgressFindUnique },
  },
}));

// The served mix rests on a Serializable upsert and a subject-scoped accuracy query, which a stub cannot prove;
// `content.service.db.test.ts` covers it against Postgres. Here it passes the pool through in author order, so
// this suite keeps testing what it always has: the gates, the parsing and the response contract.
vi.mock("./quiz-serving.service.js", () => ({
  serveQuizQuestions: vi.fn(
    async (_child: unknown, _quiz: unknown, questions: unknown[]) => questions,
  ),
}));

const { app } = await import("../../app.js");
const { auth } = await import("../../config/auth.js");

const SESSION_USER = {
  id: "user_1",
  email: "parent@example.com",
  name: "Parent One",
  image: null,
};

const PARENT: Parent = {
  id: "parent_1",
  userId: SESSION_USER.id,
  googleId: "google_profile_1",
  email: SESSION_USER.email,
  name: SESSION_USER.name,
  avatarUrl: null,
  consentGivenAt: null,
  consentVersion: null,
  deleteToken: null,
  deleteTokenExpiresAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const SUBJECT_ID = "11111111-1111-4111-8111-111111111111";
const TOPIC_ID = "22222222-2222-4222-8222-222222222222";
const LESSON_ID = "33333333-3333-4333-8333-333333333333";
const MISSING_ID = "99999999-9999-4999-8999-999999999999";

function childProfile(overrides: Partial<ChildProfile> = {}): ChildProfile {
  return {
    id: "child_1",
    firstName: "Ava",
    age: 7,
    gradeLevel: "CLASS_2",
    preferredLanguage: "en",
    readAloud: true,
    avatarCharacterId: null,
    parentId: PARENT.id,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function signInAs(child: ChildProfile | null) {
  // `getSession` returns a deep better-auth type; only the fields read are supplied.
  vi.spyOn(auth.api, "getSession").mockResolvedValue({
    user: SESSION_USER,
    session: {
      id: "session_1",
      userId: SESSION_USER.id,
      activeChildProfileId: child?.id ?? null,
    },
  } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>);
  db.parentFindUnique.mockResolvedValue(PARENT);
  db.childFindFirst.mockResolvedValue(child);
}

const JUNGLE_MASCOT = {
  id: "asset_mascot",
  url: "https://cdn.kidlearn.test/images/monkey.png",
  kind: "image" as const,
  language: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const JUNGLE_WORLD = {
  id: "world_jungle",
  slug: "jungle",
  // The admin label; a child reads `translations`.
  name: "Jungle World",
  translations: [
    { language: "en", name: "Jungle World" },
    { language: "bn", name: "জঙ্গল জগৎ" },
  ],
  palette: { primary: "#2E7D32", secondary: "#FDD835", bg: "#E8F5E9" },
  mascotAssetId: JUNGLE_MASCOT.id,
  mascotAsset: JUNGLE_MASCOT,
  status: "published" as const,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

function lessonRow(overrides: Record<string, unknown> = {}) {
  return {
    id: LESSON_ID,
    topicId: TOPIC_ID,
    worldId: JUNGLE_WORLD.id,
    slug: "letter-a-sounds",
    title: "The Letter A",
    sortOrder: 1,
    gradeLevels: ["CLASS_2", "CLASS_1"],
    status: "published",
    activityId: "activity_1",
    quizId: "quiz_1",
    explainer: validExplainer,
    explainerSchemaVersion: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    world: JUNGLE_WORLD,
    topic: { subjectId: SUBJECT_ID },
    translations: [
      {
        id: "lt_en",
        lessonId: LESSON_ID,
        language: "en",
        title: "The Letter A",
        introScript: "Hello! Today we learn the letter A.",
        introAudioAssetId: "asset_intro_en",
        introAudioAsset: {
          id: "asset_intro_en",
          url: "https://cdn.kidlearn.test/audio/en/letter-a-intro.mp3",
          kind: "audio",
        },
      },
      {
        id: "lt_bn",
        lessonId: LESSON_ID,
        language: "bn",
        title: "অক্ষর A",
        introScript: "হ্যালো! আজ আমরা A শিখব।",
        introAudioAssetId: "asset_intro_bn",
        introAudioAsset: {
          id: "asset_intro_bn",
          url: "https://cdn.kidlearn.test/audio/bn/letter-a-intro.mp3",
          kind: "audio",
        },
      },
    ],
    activity: {
      id: "activity_1",
      type: "drag_drop",
      definition: validDragDrop,
      schemaVersion: 1,
      status: "published",
    },
    quiz: {
      id: "quiz_1",
      title: "Letter A Quiz",
      status: "published",
      questions: [
        {
          id: "q1",
          quizId: "quiz_1",
          format: "mcq",
          definition: validMcq,
          schemaVersion: 1,
          sortOrder: 1,
        },
        {
          id: "q2",
          quizId: "quiz_1",
          format: "picture_select",
          definition: validPictureSelect,
          schemaVersion: 1,
          sortOrder: 2,
        },
        {
          id: "q3",
          quizId: "quiz_1",
          format: "mcq",
          definition: validMcq,
          schemaVersion: 1,
          sortOrder: 3,
        },
      ],
    },
    ...overrides,
  };
}

function everyWhereClause(): unknown[] {
  return [
    db.worldFindMany,
    db.worldFindFirst,
    db.subjectFindMany,
    db.subjectFindFirst,
    db.topicFindMany,
    db.topicFindFirst,
    db.lessonFindMany,
    db.lessonFindFirst,
    db.storyFindFirst,
  ].flatMap((fn) =>
    fn.mock.calls.map((call) => {
      const [args] = call as [{ where?: unknown } | undefined];
      return args?.where;
    }),
  );
}

beforeEach(() => {
  for (const fn of Object.values(db)) {
    fn.mockReset();
  }
  db.worldFindMany.mockResolvedValue([]);
  db.subjectFindMany.mockResolvedValue([]);
  db.topicFindMany.mockResolvedValue([]);
  db.lessonFindMany.mockResolvedValue([]);
  db.worldFindFirst.mockResolvedValue(JUNGLE_WORLD);
  db.subjectFindFirst.mockResolvedValue({ id: SUBJECT_ID });
  db.topicFindFirst.mockResolvedValue({ id: TOPIC_ID });
  db.lessonFindFirst.mockResolvedValue(null);
  db.storyFindFirst.mockResolvedValue(null);
  db.sessionEventFindMany.mockResolvedValue([]);
  db.lessonProgressFindUnique.mockResolvedValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("content route guards", () => {
  it("returns 401 UNAUTHORIZED when the request carries no session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const res = await request(app).get("/api/content/worlds");

    expect(res.status).toBe(401);
    expect(db.worldFindMany).not.toHaveBeenCalled();
  });

  it("returns 403 FORBIDDEN when the session has no active child profile", async () => {
    signInAs(null);

    const res = await request(app).get("/api/content/subjects");

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(db.subjectFindMany).not.toHaveBeenCalled();
  });

  it("rejects a malformed content id at the boundary before querying", async () => {
    signInAs(childProfile());

    const res = await request(app).get("/api/content/lessons/not-a-uuid");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(db.lessonFindFirst).not.toHaveBeenCalled();
  });
});

describe("GET /api/content/worlds", () => {
  it("returns palette and mascot so the client can theme itself (FR-WORLD-05)", async () => {
    signInAs(childProfile());
    db.worldFindMany.mockResolvedValue([JUNGLE_WORLD]);

    const res = await request(app).get("/api/content/worlds");

    expect(res.status).toBe(200);
    assertContract(
      WorldListResponseSchema,
      res.body,
      "GET /api/content/worlds",
    );
    expect(res.body.data.worlds).toEqual([
      {
        id: "world_jungle",
        slug: "jungle",
        name: "Jungle World",
        palette: { primary: "#2E7D32", secondary: "#FDD835", bg: "#E8F5E9" },
        mascot: {
          id: "asset_mascot",
          url: "https://cdn.kidlearn.test/images/monkey.png",
          kind: "image",
        },
        lessonsTotal: 0,
        lessonsDone: 0,
      },
    ]);
    expect(res.body.data.nextLesson).toBeNull();
    expect(res.body.data.hasStories).toBe(false);
  });

  it("counts the child's lessons and names the next one, with its picture", async () => {
    signInAs(childProfile());
    db.worldFindMany.mockResolvedValue([JUNGLE_WORLD]);
    const progress = [{ completedAt: new Date(), updatedAt: new Date() }];
    db.lessonFindMany.mockResolvedValue([
      { ...lessonRow(), progress },
      { ...lessonRow({ id: "lesson_2" }), progress: [] },
    ]);
    db.lessonFindFirst.mockResolvedValue({ explainer: validExplainer });
    db.storyFindFirst.mockResolvedValue({ id: "story_1" });

    const res = await request(app).get("/api/content/worlds");

    assertContract(
      WorldListResponseSchema,
      res.body,
      "GET /api/content/worlds",
    );
    expect(res.body.data).toMatchObject({
      worlds: [{ lessonsTotal: 2, lessonsDone: 1 }],
      nextLesson: { id: "lesson_2", title: "The Letter A", completed: false },
      hasStories: true,
    });
    expect(res.body.data.nextLesson.thumbnail).not.toBeNull();
  });

  it("asks Prisma only for published worlds", async () => {
    signInAs(childProfile());

    await request(app).get("/api/content/worlds");

    expect(db.worldFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: "published" } }),
    );
  });
});

describe("GET /api/content/worlds/:id/lessons", () => {
  const SECOND_TOPIC_ID = "44444444-4444-4444-8444-444444444444";
  const WORLD_ID = "55555555-5555-4555-8555-555555555555";

  function topicRow(overrides: Record<string, unknown> = {}) {
    return {
      id: TOPIC_ID,
      subjectId: SUBJECT_ID,
      slug: "letters",
      name: "Letters",
      sortOrder: 1,
      gradeLevels: ["CLASS_2"],
      status: "published",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      ...overrides,
    };
  }

  it("groups the world's lessons under their topic headings", async () => {
    signInAs(childProfile());
    const letters = topicRow();
    const numbers = topicRow({
      id: SECOND_TOPIC_ID,
      slug: "numbers",
      name: "Numbers",
      sortOrder: 2,
    });
    db.lessonFindMany.mockResolvedValue([
      { ...lessonRow(), topic: letters, progress: [{ id: "progress_1" }] },
      {
        ...lessonRow({
          id: "lesson_2",
          slug: "letter-b",
          title: "The Letter B",
          sortOrder: 2,
          translations: [{ language: "en", title: "The Letter B" }],
        }),
        topic: letters,
        progress: [],
      },
      {
        ...lessonRow({
          id: "lesson_3",
          slug: "count-to-three",
          title: "Count to Three",
          translations: [{ language: "en", title: "Count to Three" }],
          topicId: SECOND_TOPIC_ID,
          sortOrder: 1,
        }),
        topic: numbers,
        progress: [],
      },
    ]);

    const res = await request(app).get(
      `/api/content/worlds/${WORLD_ID}/lessons`,
    );

    expect(res.status).toBe(200);
    assertContract(
      WorldLessonsResponseSchema,
      res.body,
      "GET /api/content/worlds/{id}/lessons",
    );
    expect(res.body.data.world).toMatchObject({
      id: JUNGLE_WORLD.id,
      name: "Jungle World",
      mascot: { url: JUNGLE_MASCOT.url },
    });
    expect(res.body.data.topics).toEqual([
      {
        id: TOPIC_ID,
        slug: "letters",
        name: "Letters",
        sortOrder: 1,
        lessons: [
          expect.objectContaining({
            id: LESSON_ID,
            title: "The Letter A",
            completed: true,
          }),
          expect.objectContaining({
            id: "lesson_2",
            title: "The Letter B",
            completed: false,
          }),
        ],
      },
      {
        id: SECOND_TOPIC_ID,
        slug: "numbers",
        name: "Numbers",
        sortOrder: 2,
        lessons: [
          expect.objectContaining({ id: "lesson_3", title: "Count to Three" }),
        ],
      },
    ]);
  });

  it("gates the lesson, its topic and its subject — not the lesson alone", async () => {
    signInAs(childProfile({ gradeLevel: "CLASS_1" }));

    await request(app).get(`/api/content/worlds/${WORLD_ID}/lessons`);

    expect(db.lessonFindMany).toHaveBeenCalledWith({
      where: {
        worldId: JUNGLE_WORLD.id,
        status: "published",
        gradeLevels: { has: "CLASS_1" },
        // A lesson can sit under a topic tagged for another grade or a subject still in
        // draft; neither shows on the lesson's own row. The world gate rides along
        // because all four come from one `visibleLessonWhere`.
        world: { is: { status: "published" } },
        topic: {
          is: {
            status: "published",
            gradeLevels: { has: "CLASS_1" },
            subject: {
              is: { status: "published", gradeLevels: { has: "CLASS_1" } },
            },
          },
        },
      },
      orderBy: [
        { topic: { sortOrder: "asc" } },
        { topic: { id: "asc" } },
        { sortOrder: "asc" },
        { id: "asc" },
      ],
      include: {
        topic: { include: { translations: true } },
        translations: { select: { language: true, title: true } },
        progress: {
          where: { childId: "child_1", completedAt: { not: null } },
          select: { id: true },
        },
      },
    });
  });

  it("resolves the world through the published filter before reading lessons", async () => {
    signInAs(childProfile());

    await request(app).get(`/api/content/worlds/${WORLD_ID}/lessons`);

    expect(db.worldFindFirst).toHaveBeenCalledWith({
      where: { id: WORLD_ID, status: "published" },
      include: { mascotAsset: true, translations: true },
    });
  });

  it("returns 404 for an unpublished world rather than an empty list", async () => {
    signInAs(childProfile());
    db.worldFindFirst.mockResolvedValue(null);

    const res = await request(app).get(
      `/api/content/worlds/${MISSING_ID}/lessons`,
    );

    expect(res.status).toBe(404);
    expect(db.lessonFindMany).not.toHaveBeenCalled();
  });

  it("returns 200 with no topics when a published world holds nothing for this grade", async () => {
    signInAs(childProfile());
    db.lessonFindMany.mockResolvedValue([]);

    const res = await request(app).get(
      `/api/content/worlds/${WORLD_ID}/lessons`,
    );

    expect(res.status).toBe(200);
    expect(res.body.data.topics).toEqual([]);
  });

  it("rejects a non-uuid world id before touching the database", async () => {
    signInAs(childProfile());

    const res = await request(app).get("/api/content/worlds/jungle/lessons");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(db.worldFindFirst).not.toHaveBeenCalled();
  });
});

describe("GET /api/content/subjects", () => {
  it("returns only subjects that have a published lesson for the child's grade", async () => {
    signInAs(childProfile());
    db.subjectFindMany.mockResolvedValue([
      {
        id: SUBJECT_ID,
        slug: "language",
        name: "Language",
        sortOrder: 1,
        gradeLevels: ["CLASS_2"],
        status: "published",
      },
    ]);

    const res = await request(app).get("/api/content/subjects");

    expect(res.status).toBe(200);
    assertContract(
      SubjectListResponseSchema,
      res.body,
      "GET /api/content/subjects",
    );
    expect(res.body.data.subjects).toEqual([
      {
        id: SUBJECT_ID,
        slug: "language",
        name: "Language",
        sortOrder: 1,
        iconAsset: null,
      },
    ]);
  });

  it("filters on published status and grade at every level of the query", async () => {
    signInAs(childProfile({ gradeLevel: "CLASS_1" }));

    await request(app).get("/api/content/subjects");

    const visible = { status: "published", gradeLevels: { has: "CLASS_1" } };
    expect(db.subjectFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...visible,
          topics: { some: { ...visible, lessons: { some: visible } } },
        },
      }),
    );
  });

  it("returns an empty list rather than a dead tile when nothing is published", async () => {
    signInAs(childProfile());

    const res = await request(app).get("/api/content/subjects");

    expect(res.body.data.subjects).toEqual([]);
  });
});

describe("GET /api/content/subjects/:id/topics", () => {
  it("returns topics ordered by sortOrder", async () => {
    signInAs(childProfile());
    db.topicFindMany.mockResolvedValue([
      { id: TOPIC_ID, slug: "alphabet", name: "Alphabet", sortOrder: 1 },
    ]);

    const res = await request(app).get(
      `/api/content/subjects/${SUBJECT_ID}/topics`,
    );

    expect(res.status).toBe(200);
    assertContract(
      TopicListResponseSchema,
      res.body,
      "GET /api/content/subjects/{id}/topics",
    );
    expect(res.body.data.topics).toEqual([
      { id: TOPIC_ID, slug: "alphabet", name: "Alphabet", sortOrder: 1 },
    ]);
    expect(db.topicFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      }),
    );
  });

  it("returns 404 for an unknown subject", async () => {
    signInAs(childProfile());
    db.subjectFindFirst.mockResolvedValue(null);

    const res = await request(app).get(
      `/api/content/subjects/${MISSING_ID}/topics`,
    );

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(db.topicFindMany).not.toHaveBeenCalled();
  });

  it("returns 404 — not 403 — for a draft subject, so its existence stays hidden", async () => {
    signInAs(childProfile());
    // The status condition is in the lookup, so a draft row is not found; assert the condition as well as the status code.
    db.subjectFindFirst.mockResolvedValue(null);

    const res = await request(app).get(
      `/api/content/subjects/${SUBJECT_ID}/topics`,
    );

    expect(res.status).toBe(404);
    expect(db.subjectFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: SUBJECT_ID,
          status: "published",
          gradeLevels: { has: "CLASS_2" },
        },
      }),
    );
  });
});

describe("GET /api/content/topics/:id/lessons", () => {
  it("returns the list shape with progress reserved as null (file 16)", async () => {
    signInAs(childProfile());
    db.lessonFindMany.mockResolvedValue([lessonRow()]);

    const res = await request(app).get(
      `/api/content/topics/${TOPIC_ID}/lessons`,
    );

    expect(res.status).toBe(200);
    assertContract(
      LessonListResponseSchema,
      res.body,
      "GET /api/content/topics/{id}/lessons",
    );
    expect(res.body.data.lessons).toEqual([
      {
        id: LESSON_ID,
        slug: "letter-a-sounds",
        title: "The Letter A",
        worldId: "world_jungle",
        sortOrder: 1,
        thumbnailUrl: null,
        durationEstimateSec: null,
        nameAudioUrl: null,
        progress: null,
      },
    ]);
  });

  it("queries lessons published for the child's grade, ordered by sortOrder", async () => {
    signInAs(childProfile());

    await request(app).get(`/api/content/topics/${TOPIC_ID}/lessons`);

    expect(db.lessonFindMany).toHaveBeenCalledWith({
      where: {
        topicId: TOPIC_ID,
        status: "published",
        gradeLevels: { has: "CLASS_2" },
        // World, topic and subject each carry their own status; the list must agree with the detail endpoint (same `visibleLessonWhere`).
        world: { is: { status: "published" } },
        topic: {
          is: {
            status: "published",
            gradeLevels: { has: "CLASS_2" },
            subject: {
              is: { status: "published", gradeLevels: { has: "CLASS_2" } },
            },
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: { translations: { select: { language: true, title: true } } },
    });
  });

  it("returns 404 for an unknown topic", async () => {
    signInAs(childProfile());
    db.topicFindFirst.mockResolvedValue(null);

    const res = await request(app).get(
      `/api/content/topics/${MISSING_ID}/lessons`,
    );

    expect(res.status).toBe(404);
    expect(db.lessonFindMany).not.toHaveBeenCalled();
  });
});

describe("GET /api/content/lessons/:id", () => {
  it("returns intro script, explainer cards, activity and all three quiz questions in one response", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    assertContract(
      LessonDetailResponseSchema,
      res.body,
      "GET /api/content/lessons/{id}",
    );
    const { lesson } = res.body.data;
    expect(lesson.title).toBe("The Letter A");
    expect(lesson.locale).toBe("en");
    expect(lesson.introScript).toBe("Hello! Today we learn the letter A.");
    expect(lesson.explainer).toEqual(validExplainer);
    expect(lesson).not.toHaveProperty("videoUrl");
    expect(lesson.world).toEqual({
      id: "world_jungle",
      slug: "jungle",
      name: "Jungle World",
      palette: { primary: "#2E7D32", secondary: "#FDD835", bg: "#E8F5E9" },
      mascot: {
        id: "asset_mascot",
        url: "https://cdn.kidlearn.test/images/monkey.png",
        kind: "image",
      },
    });
    expect(lesson.activity).toEqual({
      id: "activity_1",
      type: "drag_drop",
      schemaVersion: 1,
      definition: validDragDrop,
    });
    expect(lesson.quiz.questions).toHaveLength(3);
    expect(
      lesson.quiz.questions.map((q: { format: string }) => q.format),
    ).toEqual(["mcq", "picture_select", "mcq"]);
    expect(lesson.quiz.questions[1].definition).toEqual(validPictureSelect);
    expect(lesson.progress).toBeNull();
  });

  it("asks for the quiz questions in author-defined order", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(db.lessonFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          quiz: { include: { questions: { orderBy: { sortOrder: "asc" } } } },
        }),
      }),
    );
  });

  it("returns a lesson with no activity or quiz attached without failing", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(
      lessonRow({ activity: null, activityId: null, quiz: null, quizId: null }),
    );

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lesson.activity).toBeNull();
    expect(res.body.data.lesson.quiz).toBeNull();
  });

  it("omits a corrupt published activity, serves the rest of the lesson, and leaks no payload", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(
      lessonRow({
        activity: {
          id: "activity_1",
          type: "drag_drop",
          schemaVersion: 1,
          status: "published",
          definition: {
            ...validDragDrop,
            correctMappings: [{ itemId: "cow", targetId: "barn" }],
          },
        },
      }),
    );

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    // One bad step is not a bad lesson: the player degrades a missing activity but not a 500.
    expect(res.status).toBe(200);
    expect(res.body.data.lesson.activity).toBeNull();
    expect(res.body.data.lesson.quiz).not.toBeNull();
    expect(res.text).not.toContain("correctMappings");
    expect(res.text).not.toContain("barn");
  });

  it("serves a null explainer for a lesson published before explainers existed", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(lessonRow({ explainer: null }));

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    assertContract(
      LessonDetailResponseSchema,
      res.body,
      "GET /api/content/lessons/{id}",
    );
    expect(res.body.data.lesson.explainer).toBeNull();
  });

  it("omits a corrupt explainer and still serves the rest of the lesson", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(
      lessonRow({
        explainer: { schemaVersion: 1, cards: [validExplainer.cards[0]] },
      }),
    );

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lesson.explainer).toBeNull();
    expect(res.body.data.lesson.activity).not.toBeNull();
  });

  it("plays a payload carrying a field this deploy does not know, without the field", async () => {
    signInAs(childProfile());
    const row = lessonRow({
      activity: {
        id: "activity_1",
        type: "drag_drop",
        schemaVersion: 1,
        status: "published",
        // Written by a newer deploy, then read after a rollback.
        definition: { ...validDragDrop, hint: "from a newer deploy" },
      },
    });
    row.quiz.questions[0] = {
      ...row.quiz.questions[0],
      // Assigned rather than spread: the row is typed from the fixture and the unknown key is the point.
      definition: Object.assign({ illustrator: "a newer deploy" }, validMcq),
    };
    db.lessonFindFirst.mockResolvedValue(row);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lesson.activity.definition).toEqual(validDragDrop);
    expect(res.body.data.lesson.quiz.questions[0].definition).toEqual(validMcq);
    expect(res.text).not.toContain("from a newer deploy");
    expect(res.text).not.toContain("illustrator");
  });

  it("serves a Class 3+ activity and question that carry no narration (FR-QUIZ-05)", async () => {
    signInAs(childProfile());
    const row = lessonRow({
      activity: {
        id: "activity_1",
        type: "drag_drop",
        schemaVersion: 1,
        status: "published",
        definition: validDragDropTextOnly,
      },
    });
    row.quiz.questions[0] = {
      ...row.quiz.questions[0],
      definition: validMcqWithoutAudio,
    };
    db.lessonFindFirst.mockResolvedValue(row);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    assertContract(
      LessonDetailResponseSchema,
      res.body,
      "GET /api/content/lessons/{id}",
    );
    expect(res.body.data.lesson.activity.definition).toEqual(
      validDragDropTextOnly,
    );
    expect(res.body.data.lesson.quiz.questions[0].definition).toEqual(
      validMcqWithoutAudio,
    );
  });

  it("omits a corrupt published quiz question and keeps the others", async () => {
    signInAs(childProfile());
    const row = lessonRow();
    row.quiz.questions[1] = {
      ...row.quiz.questions[1],
      definition: { ...validMcq, options: validMcq.options.slice(0, 2) },
    };
    db.lessonFindFirst.mockResolvedValue(row);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    const ids = res.body.data.lesson.quiz.questions.map(
      (question: { id: string }) => question.id,
    );
    expect(ids).toEqual(["q1", "q3"]);
  });

  it("serves no quiz when every question is corrupt", async () => {
    signInAs(childProfile());
    const row = lessonRow();
    row.quiz.questions = row.quiz.questions.map((question) => ({
      ...question,
      definition: { ...validMcq, options: [] },
    }));
    db.lessonFindFirst.mockResolvedValue(row);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    // An empty quiz would play a score screen for nothing; a null one is skipped.
    expect(res.status).toBe(200);
    expect(res.body.data.lesson.quiz).toBeNull();
  });

  // Both halves are individually valid (payload parses, column is a legal enum
  // member) yet describe different things, so the service compares them.
  it("omits an activity whose type disagrees with its definition", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(
      lessonRow({
        activity: {
          id: "activity_1",
          type: "trace",
          schemaVersion: 1,
          status: "published",
          definition: validDragDrop,
        },
      }),
    );

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lesson.activity).toBeNull();
    expect(res.text).not.toContain("drag_drop");
  });

  it("omits a quiz question whose format disagrees with its definition", async () => {
    signInAs(childProfile());
    const row = lessonRow();
    row.quiz.questions[0] = {
      ...row.quiz.questions[0],
      format: "match_pair",
      definition: validMcq,
    };
    db.lessonFindFirst.mockResolvedValue(row);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.text).not.toContain("match_pair");
    expect(res.body.data.lesson.quiz.questions).toHaveLength(
      row.quiz.questions.length - 1,
    );
  });

  it("serves a lesson whose column and definition agree", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lesson.activity.type).toBe(validDragDrop.type);
  });
});

// `Lesson.status` is only part of the guard: `Activity`, `Quiz` and `World` carry
// their own status, and these relations are invisible to `where` assertions, so
// the response body is inspected (rule 3).
describe("related rows carry their own status gate (backend.md §4)", () => {
  const UNPUBLISHED = ["draft", "in_review", "approved", "rejected"] as const;

  it.each(UNPUBLISHED)(
    "omits an activity in %s from a published lesson rather than serving it",
    async (status) => {
      signInAs(childProfile());
      db.lessonFindFirst.mockResolvedValue(
        lessonRow({
          activity: {
            id: "activity_1",
            type: "drag_drop",
            schemaVersion: 1,
            status,
            definition: validDragDrop,
          },
        }),
      );

      const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

      expect(res.status).toBe(200);
      expect(res.body.data.lesson.activity).toBeNull();
      expect(res.text).not.toContain("drag_drop");
    },
  );

  it.each(UNPUBLISHED)(
    "omits a quiz in %s from a published lesson rather than serving it",
    async (status) => {
      signInAs(childProfile());
      const row = lessonRow();
      db.lessonFindFirst.mockResolvedValue({
        ...row,
        quiz: { ...row.quiz, status },
      });

      const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

      expect(res.status).toBe(200);
      expect(res.body.data.lesson.quiz).toBeNull();
      expect(res.text).not.toContain("picture_select");
    },
  );

  it("still serves a published activity and quiz", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.body.data.lesson.activity).not.toBeNull();
    expect(res.body.data.lesson.quiz.questions).toHaveLength(3);
  });

  it("requires the lesson's world to be published, on both the detail and list queries", async () => {
    signInAs(childProfile());

    await request(app).get(`/api/content/lessons/${LESSON_ID}`);
    await request(app).get(`/api/content/topics/${TOPIC_ID}/lessons`);

    // A required to-one relation cannot be filtered in an `include`, so the condition sits in `where` and an unpublished world 404s the lesson.
    for (const fn of [db.lessonFindFirst, db.lessonFindMany]) {
      const [args] = fn.mock.calls[0] as [{ where: Record<string, unknown> }];
      expect(args.where.world).toEqual({ is: { status: "published" } });
    }
  });
});

describe("leak-proofing (FR-CURR-02, spec §7.3.4)", () => {
  const HIDDEN_STATUSES = [
    "draft",
    "in_review",
    "approved",
    "rejected",
    "archived",
  ];

  it("never sends a status other than published to Prisma, on any endpoint", async () => {
    signInAs(childProfile());
    await request(app).get("/api/content/worlds");
    await request(app).get("/api/content/subjects");
    await request(app).get(`/api/content/subjects/${SUBJECT_ID}/topics`);
    await request(app).get(`/api/content/topics/${TOPIC_ID}/lessons`);
    await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    const clauses = JSON.stringify(everyWhereClause());

    expect(clauses).toContain('"status":"published"');
    for (const status of HIDDEN_STATUSES) {
      expect(clauses).not.toContain(status);
    }
  });

  it("constrains every content query by status, with no unfiltered reads", async () => {
    signInAs(childProfile());
    await request(app).get("/api/content/worlds");
    await request(app).get("/api/content/subjects");
    await request(app).get(`/api/content/subjects/${SUBJECT_ID}/topics`);
    await request(app).get(`/api/content/topics/${TOPIC_ID}/lessons`);
    await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    const clauses = everyWhereClause();
    expect(clauses.length).toBeGreaterThan(0);
    for (const where of clauses) {
      expect(JSON.stringify(where)).toContain('"status":"published"');
    }
  });

  it("gates the lesson row itself on status and grade, on every lesson query", async () => {
    signInAs(childProfile({ gradeLevel: "CLASS_2" }));
    const worldId = "55555555-5555-4555-8555-555555555555";
    await request(app).get(`/api/content/worlds/${worldId}/lessons`);
    await request(app).get(`/api/content/topics/${TOPIC_ID}/lessons`);
    await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    const lessonWheres = [
      ...db.lessonFindMany.mock.calls,
      ...db.lessonFindFirst.mock.calls,
    ].map(([args]) => (args as { where?: unknown }).where);

    // The nested `topic.is.status` and `world.is.status` also contain
    // `"status":"published"`, so a substring check survives deleting the lesson's
    // own `status`; pin the top-level keys.
    expect(lessonWheres.length).toBeGreaterThanOrEqual(3);
    for (const where of lessonWheres) {
      expect(where).toMatchObject({
        status: "published",
        gradeLevels: { has: "CLASS_2" },
      });
    }
  });

  it("returns 404 for a lesson that is not tagged for the child's grade", async () => {
    signInAs(childProfile({ gradeLevel: "CLASS_2" }));
    // A kg2-only lesson fails the grade condition: 404, not 403 (a 403 would confirm the row exists).
    db.lessonFindFirst.mockResolvedValue(null);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(db.lessonFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: LESSON_ID,
          status: "published",
          gradeLevels: { has: "CLASS_2" },
          world: { is: { status: "published" } },
          topic: {
            is: {
              status: "published",
              gradeLevels: { has: "CLASS_2" },
              subject: {
                is: { status: "published", gradeLevels: { has: "CLASS_2" } },
              },
            },
          },
        },
      }),
    );
  });

  it("returns 404 for a lesson whose topic has been withdrawn to draft", async () => {
    signInAs(childProfile({ gradeLevel: "CLASS_2" }));
    // Regression: the detail endpoint gated the lesson and its world but not topic
    // or subject, so a withdrawn topic left a bookmarked lesson playable, recording
    // progress against unreviewed curriculum. The `where` is the guard, so assert it (rule 2).
    db.lessonFindFirst.mockResolvedValue(null);

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(db.lessonFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          topic: {
            is: expect.objectContaining({
              status: "published",
              subject: expect.objectContaining({
                is: expect.objectContaining({ status: "published" }),
              }),
            }),
          },
        }),
      }),
    );
  });

  it("ignores a gradeLevel query parameter — grade comes from the child row only", async () => {
    signInAs(childProfile({ gradeLevel: "CLASS_2" }));

    await request(app).get(
      `/api/content/topics/${TOPIC_ID}/lessons?gradeLevel=CLASS_3&status=draft`,
    );

    const clauses = JSON.stringify(everyWhereClause());
    expect(clauses).toContain('"has":"CLASS_2"');
    expect(clauses).not.toContain("CLASS_3");
    expect(clauses).not.toContain("draft");
  });

  it("ignores a lang query parameter — language comes from the child row only", async () => {
    signInAs(childProfile({ preferredLanguage: "en" }));
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(
      `/api/content/lessons/${LESSON_ID}?lang=bn`,
    );

    expect(res.body.data.lesson.locale).toBe("en");
    expect(res.body.data.lesson.introScript).toBe(
      "Hello! Today we learn the letter A.",
    );
  });
});

describe("locale resolution (FR-PROF-03, FR-I18N-01)", () => {
  it("serves Bangla text and intro audio to a bn-preferring child", async () => {
    signInAs(childProfile({ preferredLanguage: "bn" }));
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    const { lesson } = res.body.data;
    expect(lesson.locale).toBe("bn");
    expect(lesson.introScript).toBe("হ্যালো! আজ আমরা A শিখব।");
    expect(lesson.introAudioUrl).toBe(
      "https://cdn.kidlearn.test/audio/bn/letter-a-intro.mp3",
    );
    expect(res.text).not.toContain("Hello! Today we learn the letter A.");
  });

  it("falls back to English when the Bangla translation is missing entirely", async () => {
    signInAs(childProfile({ preferredLanguage: "bn" }));
    const row = lessonRow();
    db.lessonFindFirst.mockResolvedValue({
      ...row,
      translations: row.translations.filter((t) => t.language === "en"),
    });

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    const { lesson } = res.body.data;
    expect(lesson.locale).toBe("en");
    expect(lesson.introScript).toBe("Hello! Today we learn the letter A.");
    expect(lesson.introAudioUrl).toBe(
      "https://cdn.kidlearn.test/audio/en/letter-a-intro.mp3",
    );
  });

  it("falls back to the English intro audio when only the Bangla clip is absent", async () => {
    signInAs(childProfile({ preferredLanguage: "bn" }));
    const row = lessonRow();
    db.lessonFindFirst.mockResolvedValue({
      ...row,
      translations: row.translations.map((t) =>
        t.language === "bn"
          ? { ...t, introAudioAssetId: null, introAudioAsset: null }
          : t,
      ),
    });

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    const { lesson } = res.body.data;
    expect(lesson.locale).toBe("bn");
    expect(lesson.introScript).toBe("হ্যালো! আজ আমরা A শিখব।");
    expect(lesson.introAudioUrl).toBe(
      "https://cdn.kidlearn.test/audio/en/letter-a-intro.mp3",
    );
  });

  it("returns null rather than failing when a lesson has no translations at all", async () => {
    signInAs(childProfile());
    db.lessonFindFirst.mockResolvedValue(lessonRow({ translations: [] }));

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.status).toBe(200);
    expect(res.body.data.lesson.introScript).toBeNull();
    expect(res.body.data.lesson.introAudioUrl).toBeNull();
  });

  it("reports no fallbacks when every asset exists in the child's own locale", async () => {
    signInAs(childProfile({ preferredLanguage: "bn" }));
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.body.data.lesson.assetFallbacks).toEqual({
      introAudioUrl: false,
    });
  });

  it("flags only the asset that was substituted, not the whole lesson", async () => {
    signInAs(childProfile({ preferredLanguage: "bn" }));
    const row = lessonRow();
    db.lessonFindFirst.mockResolvedValue({
      ...row,
      translations: row.translations.map((t) =>
        t.language === "bn"
          ? { ...t, introAudioAssetId: null, introAudioAsset: null }
          : t,
      ),
    });

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    // The Bangla text is still Bangla's own; flagging the lesson wholesale would chase a translation that exists.
    expect(res.body.data.lesson.locale).toBe("bn");
    expect(res.body.data.lesson.assetFallbacks).toEqual({
      introAudioUrl: true,
    });
  });

  it("does not call an asset missing from both locales a fallback", async () => {
    signInAs(childProfile({ preferredLanguage: "bn" }));
    db.lessonFindFirst.mockResolvedValue(lessonRow({ translations: [] }));

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    // A recording nobody made is a content hole, not an untranslated asset; don't conflate "translate" with "make".
    expect(res.body.data.lesson.introAudioUrl).toBeNull();
    expect(res.body.data.lesson.assetFallbacks.introAudioUrl).toBe(false);
  });

  it("does not flag an English-preferring child as receiving a fallback", async () => {
    signInAs(childProfile({ preferredLanguage: "en" }));
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const res = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    expect(res.body.data.lesson.assetFallbacks.introAudioUrl).toBe(false);
  });
});

describe("curriculum names are localised (FR-I18N-01)", () => {
  const BANGLA = { preferredLanguage: "bn" as const };

  it("serves the world name in the child's language", async () => {
    signInAs(childProfile(BANGLA));
    db.worldFindMany.mockResolvedValue([JUNGLE_WORLD]);

    const res = await request(app).get("/api/content/worlds");

    expect(res.status).toBe(200);
    assertContract(
      WorldListResponseSchema,
      res.body,
      "GET /api/content/worlds",
    );
    expect(res.body.data.worlds[0].name).toBe("জঙ্গল জগৎ");
    expect(res.text).not.toContain("Jungle World");
  });

  it("serves the subject name in the child's language", async () => {
    signInAs(childProfile(BANGLA));
    db.subjectFindMany.mockResolvedValue([
      {
        id: SUBJECT_ID,
        slug: "literacy",
        name: "Literacy",
        sortOrder: 1,
        translations: [
          { language: "en", name: "Literacy" },
          { language: "bn", name: "সাক্ষরতা" },
        ],
      },
    ]);

    const res = await request(app).get("/api/content/subjects");

    expect(res.body.data.subjects[0].name).toBe("সাক্ষরতা");
  });

  it("serves the topic name in the child's language", async () => {
    signInAs(childProfile(BANGLA));
    db.subjectFindFirst.mockResolvedValue({ id: SUBJECT_ID });
    db.topicFindMany.mockResolvedValue([
      {
        id: TOPIC_ID,
        slug: "letters",
        name: "Letters",
        sortOrder: 1,
        translations: [
          { language: "en", name: "Letters" },
          { language: "bn", name: "অক্ষর" },
        ],
      },
    ]);

    const res = await request(app).get(
      `/api/content/subjects/${SUBJECT_ID}/topics`,
    );

    expect(res.body.data.topics[0].name).toBe("অক্ষর");
  });

  it("serves the lesson title in the child's language, on the tile and in the player", async () => {
    signInAs(childProfile(BANGLA));
    db.topicFindFirst.mockResolvedValue({ id: TOPIC_ID });
    db.lessonFindMany.mockResolvedValue([lessonRow()]);
    db.lessonFindFirst.mockResolvedValue(lessonRow());

    const list = await request(app).get(
      `/api/content/topics/${TOPIC_ID}/lessons`,
    );
    const detail = await request(app).get(`/api/content/lessons/${LESSON_ID}`);

    // Both, and the same string: a tile must not be named one thing and its screen another.
    expect(list.body.data.lessons[0].title).toBe("অক্ষর A");
    expect(detail.body.data.lesson.title).toBe("অক্ষর A");
  });

  it("falls back to English before falling back to the admin label", async () => {
    signInAs(childProfile(BANGLA));
    db.worldFindMany.mockResolvedValue([
      {
        ...JUNGLE_WORLD,
        name: "internal-jungle-v2",
        translations: [{ language: "en", name: "Jungle World" }],
      },
    ]);

    const res = await request(app).get("/api/content/worlds");

    expect(res.body.data.worlds[0].name).toBe("Jungle World");
  });

  it("falls back to the row's own label when nothing is translated", async () => {
    // Not a blank tile or a 404: content authored before a translation existed stays usable, and the gap is a content report.
    signInAs(childProfile(BANGLA));
    db.worldFindMany.mockResolvedValue([{ ...JUNGLE_WORLD, translations: [] }]);

    const res = await request(app).get("/api/content/worlds");

    expect(res.body.data.worlds[0].name).toBe("Jungle World");
  });

  it("gives an English-preferring child the English name", async () => {
    signInAs(childProfile({ preferredLanguage: "en" }));
    db.worldFindMany.mockResolvedValue([JUNGLE_WORLD]);

    const res = await request(app).get("/api/content/worlds");

    expect(res.body.data.worlds[0].name).toBe("Jungle World");
  });
});
