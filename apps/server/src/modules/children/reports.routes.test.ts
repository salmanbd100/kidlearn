/**
 * Stubs `config/prisma.js` under the general.md §5 stub exception. `store.reports`
 * is a table whose `upsert` matches on `(childId, weekStart)` like the unique
 * index (rule 1); unreviewed-content `where` clauses are asserted directly
 * (rule 2) and the badge name's gate on the response body (rule 3). The index
 * itself is asserted against the schema at the bottom (rule 4).
 */
import { readFileSync } from "node:fs";
import type { ChildProfile, Parent } from "@kidlearn/db";
import {
  type Explainer,
  validExplainer,
  WeeklyReportListResponseSchema,
} from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertContract } from "../../openapi/assert-contract.js";
import request from "../../shared/testing/request.js";

const CHILD_ID = "child_1";
const OTHER_CHILD_ID = "child_2";
const OPERATION = "GET /api/children/{id}/reports";

const NOW = new Date("2026-08-19T06:00:00.000Z");
const LAST_WEEK = "2026-08-10T00:00:00.000Z";
const WEEK_BEFORE = "2026-08-03T00:00:00.000Z";

type ReportRow = {
  childId: string;
  weekStart: Date;
  metrics: unknown;
  note: string | null;
  aiNote?: unknown;
  createdAt: Date;
};

type LessonRow = {
  id: string;
  status: string;
  worldId: string;
  explainer: Explainer;
};

/** The valid explainer fixture with one key term per card, in order. */
function explainerWith(...terms: string[]): Explainer {
  return {
    ...validExplainer,
    cards: validExplainer.cards.map((card, index) => {
      const { keyTerm: _dropped, ...rest } = card;
      const term = terms[index];
      return term === undefined
        ? rest
        : { ...rest, keyTerm: { en: term, bn: `${term}-bn` } };
    }),
  };
}

type BadgeRow = { id: string; slug: string; name: string; status: string };

type ProgressRow = { childId: string; lessonId: string; completedAt: Date };

type LedgerRow = {
  childId: string;
  rewardType: string;
  sourceType: string;
  sourceId: string | null;
  badgeId: string | null;
  createdAt: Date;
};

type StoryRow = { id: string; status: string; worldId: string };

type QuestionRow = { id: string; quizId: string };
type QuizRow = { id: string; status: string };

const store = vi.hoisted(() => ({
  reports: [] as unknown[],
  lessons: [] as unknown[],
  badges: [] as unknown[],
  worlds: [] as unknown[],
  progress: [] as unknown[],
  ledger: [] as unknown[],
  responses: [] as unknown[],
  stories: [] as unknown[],
  quizzes: [] as unknown[],
  questions: [] as unknown[],
  events: [] as Date[],
}));

const db = vi.hoisted(() => ({
  parentFindUnique: vi.fn(),
  childFindFirst: vi.fn(),
  reportFindUnique: vi.fn(),
  reportFindMany: vi.fn(),
  reportUpsert: vi.fn(),
  sessionEventFindMany: vi.fn(),
  progressFindMany: vi.fn(),
  ledgerFindMany: vi.fn(),
  quizResponseFindMany: vi.fn(),
  storyFindMany: vi.fn(),
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    parent: { findUnique: db.parentFindUnique },
    childProfile: { findFirst: db.childFindFirst },
    weeklyReport: {
      findUnique: db.reportFindUnique,
      findMany: db.reportFindMany,
      upsert: db.reportUpsert,
    },
    sessionEvent: { findMany: db.sessionEventFindMany },
    lessonProgress: { findMany: db.progressFindMany },
    rewardLedger: { findMany: db.ledgerFindMany },
    quizResponse: { findMany: db.quizResponseFindMany },
    story: { findMany: db.storyFindMany },
  },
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
  consentGivenAt: new Date("2026-01-01T00:00:00.000Z"),
  consentVersion: "1.0",
  deleteToken: null,
  deleteTokenExpiresAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

function childProfile(overrides: Partial<ChildProfile> = {}): ChildProfile {
  return {
    id: CHILD_ID,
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

function signInAs({
  child = childProfile(),
}: {
  child?: ChildProfile | null;
} = {}) {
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

const LIVE_WORLD = "world_meadow";
const DRAFT_WORLD = "world_unreviewed";

function seedCurriculum() {
  store.worlds = [
    { id: LIVE_WORLD, status: "published" },
    { id: DRAFT_WORLD, status: "draft" },
  ];
  store.lessons = [
    {
      id: "lesson_a",
      status: "published",
      worldId: LIVE_WORLD,
      explainer: explainerWith("A", "apple"),
    },
    {
      id: "lesson_b",
      status: "published",
      worldId: LIVE_WORLD,
      explainer: explainerWith("B", "2"),
    },
    {
      id: "lesson_draft",
      status: "draft",
      worldId: LIVE_WORLD,
      explainer: explainerWith("D"),
    },
    {
      id: "lesson_curtained",
      status: "published",
      worldId: DRAFT_WORLD,
      explainer: explainerWith("C"),
    },
  ] satisfies LessonRow[];
  store.stories = [
    { id: "story_live", status: "published", worldId: LIVE_WORLD },
    { id: "story_pulled", status: "draft", worldId: LIVE_WORLD },
    { id: "story_curtained", status: "published", worldId: DRAFT_WORLD },
  ] satisfies StoryRow[];
  store.quizzes = [
    { id: "quiz_live", status: "published" },
    { id: "quiz_draft", status: "draft" },
  ] satisfies QuizRow[];
  store.questions = [
    { id: "q1", quizId: "quiz_live" },
    { id: "q2", quizId: "quiz_live" },
    { id: "q_draft", quizId: "quiz_draft" },
  ] satisfies QuestionRow[];
  store.badges = [
    {
      id: "badge_first",
      slug: "first-lesson",
      name: "First Lesson",
      status: "published",
    },
    {
      id: "badge_secret",
      slug: "unreleased",
      name: "Unreleased",
      status: "draft",
    },
  ] satisfies BadgeRow[];
}

function completed(lessonId: string, at = "2026-08-11T04:00:00.000Z") {
  return { childId: CHILD_ID, lessonId, completedAt: new Date(at) };
}

function storyCompletion(
  storyId: string,
  rewardType: "star" | "coin",
  at = "2026-08-11T04:00:00.000Z",
): LedgerRow {
  return {
    childId: CHILD_ID,
    rewardType,
    sourceType: "story_completion",
    sourceId: storyId,
    badgeId: null,
    createdAt: new Date(at),
  };
}

function answered(
  questionId: string,
  isCorrect: boolean,
  at = "2026-08-11T04:00:00.000Z",
) {
  return { questionId, isCorrect, answeredAt: new Date(at) };
}

function storedReport(weekStart: string): ReportRow {
  return {
    childId: CHILD_ID,
    weekStart: new Date(weekStart),
    metrics: {
      activeDays: 3,
      learningMinutes: 42,
      newLetters: ["A"],
      newWords: [],
      newNumbers: [],
      lessonsCompleted: 2,
      storiesCompleted: 1,
      quizAccuracy: 80,
      quizFirstAttempts: 5,
      quizFirstAttemptsCorrect: 4,
      badgesEarned: [],
      noteKey: "steadyProgress",
      noteParams: { count: 2 },
    },
    note: "2 lessons finished this week. Every one of them counts.",
    createdAt: new Date("2026-08-17T02:00:00.000Z"),
  };
}

type WhereNode = {
  status?: string;
  world?: { is: { status?: string } };
};

function matchesWorld(worldId: string, node: WhereNode): boolean {
  if (node.world === undefined) return true;
  const world = (store.worlds as { id: string; status: string }[]).find(
    (row) => row.id === worldId,
  );
  if (world === undefined) return false;
  const wanted = node.world.is.status;
  return wanted === undefined || world.status === wanted;
}

// Interprets the query's clauses rather than reimplementing them: a gate the
// service stops sending stops being applied here, so a test fails (rule 2).
function visibleLessons(node: WhereNode): LessonRow[] {
  return (store.lessons as LessonRow[]).filter((lesson) => {
    if (node.status !== undefined && lesson.status !== node.status)
      return false;
    return matchesWorld(lesson.worldId, node);
  });
}

function reportsFor(childId: string): ReportRow[] {
  return (store.reports as ReportRow[]).filter(
    (row) => row.childId === childId,
  );
}

beforeEach(() => {
  store.reports = [];
  store.lessons = [];
  store.badges = [];
  store.worlds = [];
  store.progress = [];
  store.ledger = [];
  store.responses = [];
  store.stories = [];
  store.quizzes = [];
  store.questions = [];
  store.events = [];
  for (const fn of Object.values(db)) fn.mockReset();

  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);

  db.reportFindUnique.mockImplementation(
    async ({
      where,
    }: {
      where: { childId_weekStart: { childId: string; weekStart: Date } };
    }) =>
      reportsFor(where.childId_weekStart.childId).find(
        (row) =>
          row.weekStart.getTime() ===
          where.childId_weekStart.weekStart.getTime(),
      ) ?? null,
  );

  db.reportFindMany.mockImplementation(
    async ({ where }: { where: { childId: string } }) =>
      reportsFor(where.childId).sort(
        (a, b) => b.weekStart.getTime() - a.weekStart.getTime(),
      ),
  );

  // Rule 1: match on the pair the unique index covers, so the idempotency assertions mean something.
  db.reportUpsert.mockImplementation(
    async (args: {
      where: { childId_weekStart: { childId: string; weekStart: Date } };
      create: ReportRow;
      update: { metrics: unknown; note: string | null };
    }) => {
      const { childId, weekStart } = args.where.childId_weekStart;
      const rows = store.reports as ReportRow[];
      const existing = rows.find(
        (row) =>
          row.childId === childId &&
          row.weekStart.getTime() === weekStart.getTime(),
      );

      if (existing) {
        existing.metrics = args.update.metrics;
        existing.note = args.update.note;
        return existing;
      }

      const created: ReportRow = {
        childId,
        weekStart,
        metrics: args.create.metrics,
        note: args.create.note,
        createdAt: new Date(),
      };
      rows.push(created);
      return created;
    },
  );

  db.sessionEventFindMany.mockImplementation(
    async ({ where }: { where: { occurredAt: { gte: Date; lt: Date } } }) =>
      store.events
        .filter((at) => at >= where.occurredAt.gte && at < where.occurredAt.lt)
        .map((occurredAt) => ({ occurredAt })),
  );

  db.progressFindMany.mockImplementation(
    async (args: {
      where: {
        childId: string;
        completedAt: { gte: Date; lt: Date };
        lesson: { is: WhereNode };
      };
    }) => {
      const visible = new Map(
        visibleLessons(args.where.lesson.is).map((lesson) => [
          lesson.id,
          lesson,
        ]),
      );
      return (store.progress as ProgressRow[])
        .filter(
          (row) =>
            row.childId === args.where.childId &&
            row.completedAt >= args.where.completedAt.gte &&
            row.completedAt < args.where.completedAt.lt &&
            visible.has(row.lessonId),
        )
        .map((row) => ({
          completedAt: row.completedAt,
          lesson: { explainer: visible.get(row.lessonId)?.explainer ?? null },
        }));
    },
  );

  db.ledgerFindMany.mockImplementation(
    async (args: {
      where: {
        childId: string;
        rewardType: string;
        sourceType?: string;
        createdAt: { gte: Date; lt: Date };
        badge?: { is: { status?: string } };
      };
    }) => {
      const badges = new Map(
        (store.badges as BadgeRow[]).map((badge) => [badge.id, badge]),
      );

      return (store.ledger as LedgerRow[])
        .filter((row) => {
          if (row.childId !== args.where.childId) return false;
          if (row.rewardType !== args.where.rewardType) return false;
          if (
            args.where.sourceType !== undefined &&
            row.sourceType !== args.where.sourceType
          ) {
            return false;
          }
          if (
            row.createdAt < args.where.createdAt.gte ||
            row.createdAt >= args.where.createdAt.lt
          ) {
            return false;
          }
          if (args.where.badge !== undefined) {
            const badge =
              row.badgeId === null ? undefined : badges.get(row.badgeId);
            if (badge === undefined) return false;
            const wanted = args.where.badge.is.status;
            if (wanted !== undefined && badge.status !== wanted) return false;
          }
          return true;
        })
        .map((row) => {
          const badge =
            row.badgeId === null ? undefined : badges.get(row.badgeId);
          return {
            createdAt: row.createdAt,
            sourceId: row.sourceId,
            badge:
              badge === undefined
                ? null
                : { slug: badge.slug, name: badge.name },
          };
        });
    },
  );

  // The story count's gate is a second query because `RewardLedger.sourceId` is
  // text, not a relation. Interpreted, not reimplemented (rule 2).
  db.storyFindMany.mockImplementation(
    async ({ where }: { where: { id: { in: string[] } } & WhereNode }) =>
      (store.stories as StoryRow[])
        .filter((story) => {
          if (!where.id.in.includes(story.id)) return false;
          if (where.status !== undefined && story.status !== where.status)
            return false;
          return matchesWorld(story.worldId, where);
        })
        .map((story) => ({ id: story.id })),
  );

  db.quizResponseFindMany.mockImplementation(
    async ({
      where,
    }: {
      where: {
        answeredAt: { gte: Date; lt: Date };
        question?: { is: { quiz: { is: { status?: string } } } };
      };
    }) => {
      const quizzes = new Map(
        (store.quizzes as QuizRow[]).map((quiz) => [quiz.id, quiz]),
      );
      const questions = new Map(
        (store.questions as QuestionRow[]).map((question) => [
          question.id,
          question,
        ]),
      );

      return (
        store.responses as {
          questionId: string;
          isCorrect: boolean;
          answeredAt: Date;
        }[]
      ).filter((row) => {
        if (
          row.answeredAt < where.answeredAt.gte ||
          row.answeredAt >= where.answeredAt.lt
        ) {
          return false;
        }
        if (where.question === undefined) return true;
        const quizId = questions.get(row.questionId)?.quizId;
        const quiz = quizId === undefined ? undefined : quizzes.get(quizId);
        if (quiz === undefined) return false;
        const wanted = where.question.is.quiz.is.status;
        return wanted === undefined || quiz.status === wanted;
      });
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("GET /api/children/:id/reports — scoping", () => {
  it("returns 401 without a session", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null);

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("answers a signed-in parent with no further ceremony", async () => {
    signInAs();

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.status).toBe(200);
  });

  it("returns 404 for another parent's child", async () => {
    signInAs({ child: null });

    const res = await request(app).get(
      `/api/children/${OTHER_CHILD_ID}/reports`,
    );

    // Not 403: that would confirm the profile exists (NFR-SAFE-02).
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(db.reportUpsert).not.toHaveBeenCalled();
  });

  it("lists only the child in the path", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [
      storedReport(LAST_WEEK),
      { ...storedReport(WEEK_BEFORE), childId: OTHER_CHILD_ID },
    ];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.status).toBe(200);
    expect(res.body.data.reports).toHaveLength(1);
    expect(db.reportFindMany.mock.calls[0][0].where.childId).toBe(CHILD_ID);
  });
});

describe("GET /api/children/:id/reports — lazy generation", () => {
  it("generates the last completed week on the first read", async () => {
    signInAs();
    seedCurriculum();
    store.progress = [completed("lesson_a")] satisfies ProgressRow[];
    store.events = [new Date("2026-08-11T04:00:00.000Z")];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.status).toBe(200);
    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(res.body.data.reports).toHaveLength(1);
    expect(res.body.data.reports[0].weekStart).toBe(LAST_WEEK);
    expect(res.body.data.reports[0].weekEnd).toBe("2026-08-16T00:00:00.000Z");
    expect(res.body.data.reports[0].metrics).toMatchObject({
      activeDays: 1,
      lessonsCompleted: 1,
      keyTerms: [
        { en: "A", bn: "A-bn" },
        { en: "apple", bn: "apple-bn" },
      ],
    });
  });

  it("adds no row on a second read of the same week", async () => {
    signInAs();
    seedCurriculum();
    store.progress = [completed("lesson_a")] satisfies ProgressRow[];

    await request(app).get(`/api/children/${CHILD_ID}/reports`);
    const second = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(second.body.data.reports).toHaveLength(1);
    expect(store.reports).toHaveLength(1);
    expect(db.reportUpsert).toHaveBeenCalledTimes(1);
  });

  it("leaves an existing row for the last completed week alone", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [storedReport(LAST_WEEK)];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(db.reportUpsert).not.toHaveBeenCalled();
    expect(res.body.data.reports[0].metrics.learningMinutes).toBe(42);
  });

  it("reads a week stored before key terms existed, mapping its letters into key terms", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [storedReport(LAST_WEEK)];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(res.body.data.reports[0].metrics.keyTerms).toEqual([
      { en: "A", bn: "A" },
    ]);
    expect(res.body.data.reports[0].aiNote).toBeNull();
  });

  it("fills the child's current first name into a stored AI note", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [
      {
        ...storedReport(LAST_WEEK),
        aiNote: {
          en: "{{name}} finished 2 lessons this week.",
          bn: "এই সপ্তাহে {{name}} ২টি পাঠ শেষ করেছে।",
          provider: "gemini",
          model: "gemini-3.6-flash",
          promptVersion: "parentNote.v1",
        },
      },
    ];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(res.body.data.reports[0].aiNote).toEqual({
      en: "Ava finished 2 lessons this week.",
      bn: "এই সপ্তাহে Ava ২টি পাঠ শেষ করেছে।",
    });
  });

  it("falls back to no AI note when the stored one has lost its placeholder", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [
      {
        ...storedReport(LAST_WEEK),
        aiNote: {
          en: "Lovely week.",
          bn: "{{name}} সুন্দর সপ্তাহ।",
          provider: "gemini",
          model: "gemini-3.6-flash",
          promptVersion: "parentNote.v1",
        },
      },
    ];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.body.data.reports[0].aiNote).toBeNull();
    expect(res.body.data.reports[0].metrics.noteKey).toBe("steadyProgress");
  });

  it("never asks a model on a parent's read", async () => {
    signInAs();
    seedCurriculum();
    store.progress = [completed("lesson_a")] satisfies ProgressRow[];

    await request(app).get(`/api/children/${CHILD_ID}/reports`);

    const upsert = db.reportUpsert.mock.calls[0][0];
    expect(upsert.create).not.toHaveProperty("aiNote");
    expect(upsert.update).not.toHaveProperty("aiNote");
  });

  it("fills only one week, leaving older gaps to the cron job", async () => {
    signInAs();
    seedCurriculum();

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    // A parent returning after a long absence gets last week's card at once, not an aggregation per missing week.
    expect(db.reportUpsert).toHaveBeenCalledTimes(1);
    expect(res.body.data.reports).toHaveLength(1);
  });

  it("generates nothing for a week the child did not exist in", async () => {
    // Created Wednesday, so the last completed week ended before the profile did;
    // aggregating it would store a `quietWeek` note as the first thing a parent reads.
    signInAs({
      child: childProfile({ createdAt: new Date("2026-08-19T05:00:00.000Z") }),
    });
    seedCurriculum();

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.status).toBe(200);
    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(res.body.data.reports).toEqual([]);
    expect(db.reportUpsert).not.toHaveBeenCalled();
  });

  it("generates the partial week a child was created in, once it has ended", async () => {
    // Created on the Tuesday of that week and the child learned in part of it, so withhold nothing.
    signInAs({
      child: childProfile({ createdAt: new Date("2026-08-11T05:00:00.000Z") }),
    });
    seedCurriculum();
    store.events = [new Date("2026-08-12T04:00:00.000Z")];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.body.data.reports).toHaveLength(1);
    expect(res.body.data.reports[0].weekStart).toBe(LAST_WEEK);
  });

  it("returns every past week, newest first", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [storedReport(WEEK_BEFORE), storedReport(LAST_WEEK)];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(
      res.body.data.reports.map((report: { weekStart: string }) =>
        report.weekStart.slice(0, 10),
      ),
    ).toEqual(["2026-08-10", "2026-08-03"]);
  });

  it("stores the English note beside the key it was rendered from", async () => {
    signInAs();
    seedCurriculum();
    store.progress = [completed("lesson_a")] satisfies ProgressRow[];
    // A finished lesson always leaves session events; without them `quietWeek` would claim first.
    store.events = [new Date("2026-08-11T04:00:00.000Z")];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    const report = res.body.data.reports[0];
    expect(report.metrics.noteKey).toBe("steadyProgress");
    expect(report.metrics.noteParams).toEqual({ count: 1 });
    // The stored string is a fallback; the client renders from the key so the note can be Bangla.
    expect(report.note).toContain("1 lessons finished this week");
  });

  it("omits a stored week whose metrics no longer parse", async () => {
    signInAs();
    seedCurriculum();
    store.reports = [
      storedReport(LAST_WEEK),
      { ...storedReport(WEEK_BEFORE), metrics: { activeDays: "three" } },
    ];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    // One unreadable blob must not 500 a parent's whole history: the week is dropped and logged.
    expect(res.status).toBe(200);
    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(res.body.data.reports).toHaveLength(1);
  });
});

describe("GET /api/children/:id/reports — what the figures may see", () => {
  it("counts the local week, not seven UTC days", async () => {
    signInAs();
    seedCurriculum();
    // 16 Aug 18:30 UTC is 17 Aug in Dhaka, the Monday after the reported week; a UTC window would include it.
    store.events = [new Date("2026-08-16T18:30:00.000Z")];
    store.progress = [
      completed("lesson_a", "2026-08-16T18:30:00.000Z"),
    ] satisfies ProgressRow[];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.body.data.reports[0].metrics).toMatchObject({
      activeDays: 0,
      lessonsCompleted: 0,
    });
    const window = db.sessionEventFindMany.mock.calls[0][0].where.occurredAt;
    expect(window.gte.toISOString()).toBe("2026-08-09T18:00:00.000Z");
    expect(window.lt.toISOString()).toBe("2026-08-16T18:00:00.000Z");
  });

  it("keeps a draft lesson's concepts out of the report", async () => {
    signInAs();
    seedCurriculum();
    store.progress = [
      completed("lesson_a"),
      completed("lesson_draft"),
    ] satisfies ProgressRow[];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.body.data.reports[0].metrics.keyTerms).toEqual([
      { en: "A", bn: "A-bn" },
      { en: "apple", bn: "apple-bn" },
    ]);
    // Rule 2: assert the clause that keeps the draft row out of the aggregate.
    expect(db.progressFindMany.mock.calls[0][0].where.lesson).toEqual({
      is: { status: "published", world: { is: { status: "published" } } },
    });
  });

  it("keeps a lesson in an unreviewed world out of the report", async () => {
    signInAs();
    seedCurriculum();
    store.progress = [completed("lesson_curtained")] satisfies ProgressRow[];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    // `World.status` defaults to draft and takes its lessons down with it.
    expect(res.body.data.reports[0].metrics).toMatchObject({
      lessonsCompleted: 0,
      keyTerms: [],
    });
  });

  it("counts a finished story once, though it wrote two ledger rows", async () => {
    signInAs();
    seedCurriculum();
    store.ledger = [
      storyCompletion("story_live", "star"),
      storyCompletion("story_live", "coin"),
    ] satisfies LedgerRow[];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.body.data.reports[0].metrics.storiesCompleted).toBe(1);
  });

  it("stops counting a story that has been pulled from the catalogue", async () => {
    signInAs();
    seedCurriculum();
    store.ledger = [
      storyCompletion("story_live", "star"),
      storyCompletion("story_pulled", "star"),
      storyCompletion("story_curtained", "star"),
    ] satisfies LedgerRow[];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    // The ledger rows stay (the stars were earned), but a figure about withdrawn content is not one a parent is told.
    expect(res.body.data.reports[0].metrics.storiesCompleted).toBe(1);
    // Rule 2: the gate is a `where` on a second query.
    expect(db.storyFindMany.mock.calls[0][0].where).toMatchObject({
      status: "published",
      world: { is: { status: "published" } },
    });
  });

  it("keeps answers to an unpublished quiz out of the accuracy", async () => {
    signInAs();
    seedCurriculum();
    store.responses = [
      answered("q1", true),
      answered("q_draft", false, "2026-08-11T04:01:00.000Z"),
    ];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    // 100% of one published answer, not 50% of two: a withdrawn quiz does not shape the figure.
    expect(res.body.data.reports[0].metrics).toMatchObject({
      quizAccuracy: 100,
      quizFirstAttempts: 1,
    });
    expect(db.quizResponseFindMany.mock.calls[0][0].where.question).toEqual({
      is: { quiz: { is: { status: "published" } } },
    });
  });

  it("names badges earned in the week and omits unpublished ones", async () => {
    signInAs();
    seedCurriculum();
    store.ledger = [
      {
        childId: CHILD_ID,
        rewardType: "badge",
        sourceType: "badge_unlock",
        sourceId: null,
        badgeId: "badge_first",
        createdAt: new Date("2026-08-11T04:00:00.000Z"),
      },
      {
        childId: CHILD_ID,
        rewardType: "badge",
        sourceType: "badge_unlock",
        sourceId: null,
        badgeId: "badge_secret",
        createdAt: new Date("2026-08-12T04:00:00.000Z"),
      },
    ] satisfies LedgerRow[];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    // Rule 3: the name arrives through a relation, so only the response body shows its gate.
    expect(res.body.data.reports[0].metrics.badgesEarned).toEqual([
      { slug: "first-lesson", name: "First Lesson" },
    ]);
    const badgeCall = db.ledgerFindMany.mock.calls.find(
      (call) => call[0].where.rewardType === "badge",
    );
    expect(badgeCall?.[0].where.badge).toEqual({
      is: { status: "published" },
    });
  });

  it("reports first-attempt accuracy over the week's answers", async () => {
    signInAs();
    seedCurriculum();
    store.responses = [
      {
        questionId: "q1",
        isCorrect: true,
        answeredAt: new Date("2026-08-11T04:00:00.000Z"),
      },
      {
        questionId: "q2",
        isCorrect: false,
        answeredAt: new Date("2026-08-11T04:01:00.000Z"),
      },
      {
        questionId: "q2",
        isCorrect: true,
        answeredAt: new Date("2026-08-11T04:02:00.000Z"),
      },
    ];

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    expect(res.body.data.reports[0].metrics).toMatchObject({
      quizAccuracy: 50,
      quizFirstAttempts: 2,
      quizFirstAttemptsCorrect: 1,
    });
  });

  it("reports a null accuracy for a week with no answers", async () => {
    signInAs();
    seedCurriculum();

    const res = await request(app).get(`/api/children/${CHILD_ID}/reports`);

    assertContract(WeeklyReportListResponseSchema, res.body, OPERATION);
    expect(res.body.data.reports[0].metrics.quizAccuracy).toBeNull();
  });
});

describe("one-row-per-week contract", () => {
  // The idempotency assertions rest on the unique index, which a stub cannot demonstrate, so assert its declaration.
  it("declares the unique index generation upserts against", () => {
    const schema = readFileSync(
      new URL(
        "../../../../../packages/db/prisma/schema.prisma",
        import.meta.url,
      ),
      "utf8",
    );

    const model = schema.slice(
      schema.indexOf("model WeeklyReport {"),
      schema.indexOf("model AIGenerationJob {"),
    );

    expect(model).toContain("@@unique([childId, weekStart])");
    // A date column, not a timestamp: two instants inside one Monday must not be two rows.
    expect(model).toContain("weekStart DateTime     @db.Date");
  });
});
