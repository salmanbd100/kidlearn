import {
  ContentDeletedResponseSchema,
  DELETABLE_CONTENT_RESOURCES,
  DeleteImpactResponseSchema,
} from "@kidlearn/types";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../app.js";
import { adminAuth } from "../../../config/auth.js";
import { prisma } from "../../../config/prisma.js";
import { assertContract } from "../../../openapi/assert-contract.js";
import {
  createChild,
  createCurriculum,
  createParent,
  createSignedInAdmin,
} from "../../../shared/testing/factories.js";

const BASE = "/api/admin/content";

function signInAs(user: { id: string; email: string }) {
  // Only the fields the guards read, narrowing the deep better-auth return type.
  vi.spyOn(adminAuth.api, "getSession").mockResolvedValue({
    user: { ...user, name: "Someone" },
    session: { id: "session", userId: user.id, createdAt: new Date() },
  } as unknown as Awaited<ReturnType<typeof adminAuth.api.getSession>>);
}

beforeEach(async () => {
  const admin = await createSignedInAdmin();
  signInAs({ id: admin.authUserId ?? "", email: admin.email });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const createActivity = () =>
  prisma.activity.create({ data: { type: "match", definition: {} } });

/** A published lesson with a quiz and an activity, which one child has finished and been paid for. */
async function createPlayedLesson() {
  const curriculum = await createCurriculum();
  const lessonId = curriculum.lesson.id;
  const quiz = await prisma.quiz.create({
    data: {
      status: "published",
      questions: { create: { format: "mcq", definition: {}, sortOrder: 0 } },
    },
    include: { questions: true },
  });
  const activity = await createActivity();
  await prisma.lesson.update({
    where: { id: lessonId },
    data: { quizId: quiz.id, activityId: activity.id },
  });

  const child = await createChild((await createParent()).id);
  await prisma.lessonProgress.create({
    data: { childId: child.id, lessonId, completedAt: new Date() },
  });
  await prisma.quizResponse.create({
    data: {
      childId: child.id,
      questionId: quiz.questions[0]?.id ?? "",
      answer: "a",
      isCorrect: true,
    },
  });
  await prisma.quizServing.create({
    data: { childId: child.id, quizId: quiz.id, band: "default" },
  });
  await prisma.rewardLedger.create({
    data: {
      childId: child.id,
      rewardType: "star",
      amount: 3,
      sourceType: "lesson_completion",
      sourceId: lessonId,
    },
  });
  return { ...curriculum, quiz, activity, child };
}

async function readImpact(path: string) {
  const res = await request(app).get(`${BASE}/${path}/delete-impact`);
  expect(res.status).toBe(200);
  assertContract(
    DeleteImpactResponseSchema,
    res.body,
    "GET /api/admin/content/{resource}/{id}/delete-impact",
  );
  return res.body.data;
}

async function remove(path: string) {
  const res = await request(app).delete(`${BASE}/${path}`);
  expect(res.status).toBe(200);
  assertContract(
    ContentDeletedResponseSchema,
    res.body,
    "DELETE /api/admin/content/{resource}/{id}",
  );
}

const countRows = async () => ({
  subjects: await prisma.subject.count(),
  topics: await prisma.topic.count(),
  lessons: await prisma.lesson.count(),
  quizzes: await prisma.quiz.count(),
  activities: await prisma.activity.count(),
  progress: await prisma.lessonProgress.count(),
  answers: await prisma.quizResponse.count(),
  stars: await prisma.rewardLedger.count({ where: { rewardType: "star" } }),
});

describe("deleting curriculum content", () => {
  it("deletes a published subject with everything inside it, and keeps the stars", async () => {
    const { subject } = await createPlayedLesson();

    expect(await readImpact(`subjects/${subject.id}`)).toEqual({
      topicCount: 1,
      lessonCount: 1,
      childCount: 1,
    });
    await remove(`subjects/${subject.id}`);

    expect(await countRows()).toEqual({
      subjects: 0,
      topics: 0,
      lessons: 0,
      quizzes: 0,
      activities: 0,
      progress: 0,
      answers: 0,
      stars: 1,
    });
  });

  it("deletes a topic and leaves its subject", async () => {
    const { topic } = await createPlayedLesson();

    expect(await readImpact(`topics/${topic.id}`)).toEqual({
      topicCount: 0,
      lessonCount: 1,
      childCount: 1,
    });
    await remove(`topics/${topic.id}`);

    expect(await countRows()).toMatchObject({
      subjects: 1,
      topics: 0,
      lessons: 0,
      quizzes: 0,
    });
  });

  it("deletes one lesson and touches nothing of another", async () => {
    const { lesson } = await createPlayedLesson();
    const other = await createPlayedLesson();

    expect(await readImpact(`lessons/${lesson.id}`)).toEqual({
      topicCount: 0,
      lessonCount: 0,
      childCount: 1,
    });
    await remove(`lessons/${lesson.id}`);

    expect(await countRows()).toMatchObject({
      lessons: 1,
      quizzes: 1,
      activities: 1,
      progress: 1,
      answers: 1,
    });
    expect(
      await prisma.lesson.findUnique({ where: { id: other.lesson.id } }),
    ).toMatchObject({ quizId: other.quiz.id, activityId: other.activity.id });
  });

  it("keeps an activity that another lesson still uses", async () => {
    const { lesson, activity } = await createPlayedLesson();
    const { lesson: sharing } = await createCurriculum();
    await prisma.lesson.update({
      where: { id: sharing.id },
      data: { activityId: activity.id },
    });

    await remove(`lessons/${lesson.id}`);

    expect(
      await prisma.lesson.findUnique({ where: { id: sharing.id } }),
    ).toMatchObject({ activityId: activity.id });
  });
});

describe("deleting the parts of a lesson", () => {
  it("deletes a quiz with its answers and leaves the lesson and its progress", async () => {
    const { lesson, quiz } = await createPlayedLesson();

    expect(await readImpact(`quizzes/${quiz.id}`)).toMatchObject({
      childCount: 1,
    });
    await remove(`quizzes/${quiz.id}`);

    expect(await countRows()).toMatchObject({
      quizzes: 0,
      answers: 0,
      progress: 1,
    });
    expect(
      await prisma.lesson.findUnique({ where: { id: lesson.id } }),
    ).toMatchObject({ quizId: null });
  });

  it("deletes an activity and leaves the lesson", async () => {
    const { lesson, activity } = await createPlayedLesson();

    expect(await readImpact(`activities/${activity.id}`)).toMatchObject({
      childCount: 0,
    });
    await remove(`activities/${activity.id}`);

    expect(
      await prisma.lesson.findUnique({ where: { id: lesson.id } }),
    ).toMatchObject({ activityId: null });
  });
});

describe("deleting stories and badges", () => {
  it("deletes a story with its pages", async () => {
    const story = await prisma.story.create({
      data: {
        slug: "kind-crow",
        title: "The Kind Crow",
        theme: "Sharing",
        pages: { create: { sortOrder: 1 } },
      },
    });

    await remove(`stories/${story.id}`);

    expect(await prisma.story.count()).toBe(0);
    expect(await prisma.storyPage.count()).toBe(0);
  });

  it("takes an earned badge away from the children who had it", async () => {
    const badge = await prisma.badge.create({
      data: {
        slug: "reader",
        name: "Reader",
        ruleType: "stories_completed",
        rule: { count: 1 },
      },
    });
    const child = await createChild((await createParent()).id);
    await prisma.rewardLedger.create({
      data: {
        childId: child.id,
        rewardType: "badge",
        amount: 1,
        sourceType: "badge_unlock",
        sourceId: badge.slug,
        badgeId: badge.id,
      },
    });

    expect(await readImpact(`badges/${badge.id}`)).toMatchObject({
      childCount: 1,
    });
    await remove(`badges/${badge.id}`);

    expect(await prisma.badge.count()).toBe(0);
    expect(await prisma.rewardLedger.count()).toBe(0);
  });
});

describe("refusing a delete", () => {
  const MISSING = "dddddddd-0000-4000-8000-000000000001";

  it.each(DELETABLE_CONTENT_RESOURCES)(
    "answers 404 for a missing row in %s",
    async (resource) => {
      const path = `${BASE}/${resource}/${MISSING}`;

      expect((await request(app).delete(path)).status).toBe(404);
      expect((await request(app).get(`${path}/delete-impact`)).status).toBe(
        404,
      );
    },
  );

  it("answers 400 for an id that is not a uuid", async () => {
    expect((await request(app).delete(`${BASE}/lessons/nope`)).status).toBe(
      400,
    );
  });

  it("answers 403 to a parent, and deletes nothing", async () => {
    const { lesson } = await createCurriculum();
    const parent = await createParent();
    signInAs({ id: parent.userId, email: parent.email });

    const res = await request(app).delete(`${BASE}/lessons/${lesson.id}`);

    expect(res.status).toBe(403);
    expect(await prisma.lesson.count()).toBe(1);
  });
});
