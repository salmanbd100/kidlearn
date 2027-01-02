import {
  AdminParentPageResponseSchema,
  ClassProgressReportResponseSchema,
  CONSENT_VERSION,
  MIN_CHILDREN_FOR_CLASS_PROGRESS,
} from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../app.js";
import { adminAuth } from "../../config/auth.js";
import { prisma } from "../../config/prisma.js";
import { assertContract } from "../../openapi/assert-contract.js";
import {
  createChild,
  createCurriculum,
  createParent,
  createSignedInAdmin,
} from "../../shared/testing/factories.js";
import request from "../../shared/testing/request.js";

// Against Postgres, not a stub: the consent gate, the search and the totals are all decided inside the queries.

const PARENTS_PATH = "/api/admin/parents";
const PROGRESS_PATH = "/api/admin/analytics/progress";
const CONSENTED = {
  consentGivenAt: new Date("2026-12-30T00:00:00.000Z"),
  consentVersion: CONSENT_VERSION,
};

function signInAs(userId: string) {
  // Only the fields the guards read are supplied; the deep better-auth return type is narrowed here.
  vi.spyOn(adminAuth.api, "getSession").mockResolvedValue({
    user: { id: userId, email: "someone@example.test", name: "Someone" },
    session: { id: `session-${userId}`, userId, createdAt: new Date() },
  } as unknown as Awaited<ReturnType<typeof adminAuth.api.getSession>>);
}

beforeEach(async () => {
  const admin = await createSignedInAdmin();
  signInAs(admin.authUserId ?? "");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("who may read family data", () => {
  it.each([PARENTS_PATH, PROGRESS_PATH])(
    "refuses a signed-in parent on %s",
    async (path) => {
      const parent = await createParent(CONSENTED);
      signInAs(parent.userId);

      const res = await request(app).get(path);

      expect(res.status).toBe(403);
    },
  );

  it.each([PARENTS_PATH, PROGRESS_PATH])(
    "refuses a request with no session on %s",
    async (path) => {
      vi.spyOn(adminAuth.api, "getSession").mockResolvedValue(null);

      const res = await request(app).get(path);

      expect(res.status).toBe(401);
    },
  );
});

describe("GET /api/admin/parents", () => {
  async function list(query: Record<string, string | number> = {}) {
    const res = await request(app).get(PARENTS_PATH).query(query);
    expect(res.status).toBe(200);
    assertContract(AdminParentPageResponseSchema, res.body, "listParents");
    return res.body.data;
  }

  it("lists each parent with only their own children", async () => {
    const first = await createParent({
      ...CONSENTED,
      name: "Nadia",
      createdAt: new Date("2026-12-01T00:00:00.000Z"),
    });
    const second = await createParent({
      ...CONSENTED,
      name: "Karim",
      createdAt: new Date("2026-12-02T00:00:00.000Z"),
    });
    const mina = await createChild(first.id);
    await createChild(second.id, { firstName: "Rafi", gradeLevel: "CLASS_3" });

    const data = await list();

    expect(data.total).toBe(2);
    expect(data.nextCursor).toBeNull();
    expect(data.parents.map((p: { name: string }) => p.name)).toEqual([
      "Karim",
      "Nadia",
    ]);
    expect(data.parents[1]).toEqual({
      id: first.id,
      name: "Nadia",
      email: first.email,
      joinedAt: "2026-12-01T00:00:00.000Z",
      signUpSource: null,
      signUpCampaign: null,
      hasCurrentConsent: true,
      childCount: 1,
      children: [{ id: mina.id, firstName: "Mina", gradeLevel: "CLASS_1" }],
    });
  });

  it("names the post a parent signed up from", async () => {
    const parent = await createParent();
    await prisma.user.update({
      where: { id: parent.userId },
      data: { signUpSource: "facebook", signUpCampaign: "reel-pairing" },
    });

    expect((await list()).parents[0]).toMatchObject({
      signUpSource: "facebook",
      signUpCampaign: "reel-pairing",
    });
  });

  it.each([
    ["an older text", { ...CONSENTED, consentVersion: "2026-12-v2" }],
    ["nothing", {}],
  ])(
    "withholds the children of a parent who has agreed to %s",
    async (_label, consent) => {
      const parent = await createParent({ ...consent, name: "Nadia" });
      await createChild(parent.id);

      const [row] = (await list()).parents;
      expect(row).toMatchObject({
        hasCurrentConsent: false,
        childCount: 1,
        children: [],
      });

      // A hit would confirm that the withheld child exists.
      expect((await list({ q: "mina" })).total).toBe(0);
      expect((await list({ q: "nadia" })).total).toBe(1);
    },
  );

  it("searches name, email and child, whatever the case", async () => {
    const parent = await createParent({
      ...CONSENTED,
      name: "Nadia Rahman",
      email: "nadia@example.test",
    });
    await createChild(parent.id);
    await createParent({ ...CONSENTED, name: "Karim" });

    for (const q of ["RAHMAN", "nadia@", "miNa", "  rahman  "]) {
      const data = await list({ q });
      expect(data.total).toBe(1);
      expect(data.parents[0].id).toBe(parent.id);
    }
    expect((await list({ q: "nobody" })).parents).toEqual([]);
  });

  it("pages through everyone exactly once, even when they joined together", async () => {
    const createdAt = new Date("2026-12-01T00:00:00.000Z");
    const ids: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      ids.push((await createParent({ createdAt })).id);
    }

    const seen: string[] = [];
    let before: string | null = null;
    do {
      const data = await list({ limit: 2, ...(before ? { before } : {}) });
      expect(data.total).toBe(5);
      seen.push(...data.parents.map((p: { id: string }) => p.id));
      before = data.nextCursor;
    } while (before !== null);

    expect(seen).toHaveLength(5);
    expect(new Set(seen)).toEqual(new Set(ids));
  });

  it("carries on when the last parent of a page has since been deleted", async () => {
    for (let i = 0; i < 4; i += 1) await createParent();
    const first = await list({ limit: 2 });
    await prisma.parent.delete({ where: { id: first.parents[1].id } });

    const next = await list({ limit: 2, before: first.nextCursor });

    expect(next.parents).toHaveLength(2);
    expect(next.nextCursor).toBeNull();
  });

  it.each([
    { limit: 0 },
    { limit: 101 },
    { before: "x" },
    { before: "2026-12-01T00:00:00.000Z_x" },
    { parentId: "x" },
  ])("rejects %o", async (query) => {
    const res = await request(app).get(PARENTS_PATH).query(query);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });
});

describe("GET /api/admin/analytics/progress", () => {
  async function createClass(
    size = MIN_CHILDREN_FOR_CLASS_PROGRESS,
    consent: Parameters<typeof createParent>[0] = CONSENTED,
  ) {
    const parent = await createParent(consent);
    const children = [];
    for (let i = 0; i < size; i += 1) {
      children.push(await createChild(parent.id));
    }
    return children;
  }

  async function report() {
    const res = await request(app).get(PROGRESS_PATH);
    expect(res.status).toBe(200);
    assertContract(
      ClassProgressReportResponseSchema,
      res.body,
      "getClassProgressReport",
    );
    return res.body.data;
  }

  it("returns all five classes, empty ones included", async () => {
    const { classes } = await report();

    expect(classes).toEqual(
      ["CLASS_1", "CLASS_2", "CLASS_3", "CLASS_4", "CLASS_5"].map(
        (gradeLevel) => ({
          gradeLevel,
          children: 0,
          isWithheld: false,
          subjects: [],
        }),
      ),
    );
  });

  it("totals a class's completions, starts and scores by subject", async () => {
    const { subject, topic, lesson } = await createCurriculum();
    const second = await prisma.lesson.create({
      data: {
        topicId: topic.id,
        slug: "second",
        title: "Second",
        gradeLevels: ["CLASS_1"],
        status: "published",
      },
    });
    const [a, b, c, d, e] = await createClass();
    // Moved up a class: their Class 1 record belongs to neither class's figures.
    const older = await createChild(a.parentId, {
      gradeLevel: "CLASS_2",
    });
    const completedAt = new Date();
    await prisma.lessonProgress.createMany({
      data: [
        { childId: a.id, lessonId: lesson.id, completedAt, score: 100 },
        { childId: a.id, lessonId: second.id, completedAt, score: 50 },
        { childId: b.id, lessonId: lesson.id, score: 60 },
        { childId: c.id, lessonId: lesson.id, score: 60 },
        { childId: d.id, lessonId: lesson.id, score: 60 },
        { childId: e.id, lessonId: lesson.id, score: 60 },
        { childId: older.id, lessonId: lesson.id, completedAt, score: 0 },
      ],
    });

    const { classes } = await report();

    expect(classes[0]).toEqual({
      gradeLevel: "CLASS_1",
      children: 5,
      isWithheld: false,
      subjects: [
        {
          subjectId: subject.id,
          slug: subject.slug,
          name: { en: "Test Subject", bn: null },
          lessons: 2,
          isWithheld: false,
          childrenStarted: 5,
          lessonsCompleted: 2,
          percent: 20,
          averageScore: 65,
          isAverageScoreWithheld: false,
        },
      ],
    });
  });

  it("withholds a class until it has enough children to hide one among them", async () => {
    const { lesson } = await createCurriculum();
    const [child] = await createClass(MIN_CHILDREN_FOR_CLASS_PROGRESS - 1);
    await prisma.lessonProgress.create({
      data: {
        childId: child.id,
        lessonId: lesson.id,
        completedAt: new Date(),
        score: 40,
      },
    });

    expect((await report()).classes[0]).toEqual({
      gradeLevel: "CLASS_1",
      children: MIN_CHILDREN_FOR_CLASS_PROGRESS - 1,
      isWithheld: true,
      subjects: [],
    });

    await createChild(child.parentId);

    const [class1] = (await report()).classes;
    expect(class1.isWithheld).toBe(false);
    expect(class1.subjects).toHaveLength(1);
  });

  it("withholds a subject until enough of the class has started it", async () => {
    const { lesson } = await createCurriculum();
    const children = await createClass(MIN_CHILDREN_FOR_CLASS_PROGRESS + 1);
    const completedAt = new Date();
    const finish = (some: typeof children) =>
      prisma.lessonProgress.createMany({
        data: some.map((child) => ({
          childId: child.id,
          lessonId: lesson.id,
          completedAt,
          score: 40,
        })),
      });

    await finish(children.slice(0, MIN_CHILDREN_FOR_CLASS_PROGRESS - 1));

    expect((await report()).classes[0].subjects[0]).toMatchObject({
      isWithheld: true,
      childrenStarted: null,
      lessonsCompleted: null,
      percent: null,
      averageScore: null,
      isAverageScoreWithheld: true,
    });

    await finish(
      children.slice(MIN_CHILDREN_FOR_CLASS_PROGRESS - 1).slice(0, 1),
    );

    expect((await report()).classes[0].subjects[0]).toMatchObject({
      isWithheld: false,
      childrenStarted: MIN_CHILDREN_FOR_CLASS_PROGRESS,
      averageScore: 40,
      isAverageScoreWithheld: false,
    });
  });

  it("withholds an average that only a few children's scores make up", async () => {
    const { lesson } = await createCurriculum();
    const children = await createClass();
    await prisma.lessonProgress.createMany({
      data: children.map((child, index) => ({
        childId: child.id,
        lessonId: lesson.id,
        score: index === 0 ? 40 : null,
      })),
    });

    expect((await report()).classes[0].subjects[0]).toMatchObject({
      isWithheld: false,
      childrenStarted: MIN_CHILDREN_FOR_CLASS_PROGRESS,
      averageScore: null,
      isAverageScoreWithheld: true,
    });
  });

  it("leaves out children whose parent has not accepted the current text", async () => {
    const { lesson } = await createCurriculum();
    const counted = await createClass();
    const uncounted = await createClass(MIN_CHILDREN_FOR_CLASS_PROGRESS, {
      ...CONSENTED,
      consentVersion: "2026-12-v2",
    });
    await prisma.lessonProgress.createMany({
      data: [
        ...counted.map((child) => ({ childId: child.id, score: 80 })),
        ...uncounted.map((child) => ({ childId: child.id, score: 0 })),
      ].map((row) => ({ ...row, lessonId: lesson.id })),
    });

    const [class1] = (await report()).classes;
    expect(class1.children).toBe(MIN_CHILDREN_FOR_CLASS_PROGRESS);
    expect(class1.subjects[0]).toMatchObject({
      childrenStarted: MIN_CHILDREN_FOR_CLASS_PROGRESS,
      averageScore: 80,
    });
  });

  it("says nothing about percent where a class has no children", async () => {
    await createCurriculum();

    const { classes } = await report();

    expect(classes[0].subjects[0]).toMatchObject({
      lessons: 1,
      percent: null,
      averageScore: null,
    });
  });

  it.each(["subject", "topic", "lesson"] as const)(
    "leaves out a lesson whose %s is not published",
    async (level) => {
      const { lesson } = await createCurriculum("published", {
        [level]: { status: "draft" },
      });
      const [child] = await createClass();
      await prisma.lessonProgress.create({
        data: {
          childId: child.id,
          lessonId: lesson.id,
          completedAt: new Date(),
        },
      });

      const { classes } = await report();

      expect(classes[0]).toMatchObject({
        children: 5,
        isWithheld: false,
        subjects: [],
      });
    },
  );
});
