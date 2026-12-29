import type { ChildProfile, ContentStatus, Prisma } from "@kidlearn/db";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  createChild,
  createCurriculum,
  createParent,
} from "../../shared/testing/factories.js";
import { reportLessonStep } from "../progress/lesson-progress.service.js";
import { listSubjectLessonsForChild } from "./content.service.js";
import { getHomeForChild } from "./home.service.js";

let child: ChildProfile;

beforeEach(async () => {
  const parent = await createParent();
  child = await createChild(parent.id, { gradeLevel: "CLASS_1" });
});

const at = (day: number) => new Date(Date.UTC(2026, 0, day));

/** Sets `updatedAt` as well, which is what "played last" is read from. */
function play(
  lessonId: string,
  day: number,
  isFinished: boolean,
  childId = child.id,
) {
  return prisma.lessonProgress.create({
    data: {
      childId,
      lessonId,
      updatedAt: at(day),
      completedAt: isFinished ? at(day) : null,
    },
  });
}

/** Two subjects in a fixed order on the home screen, with two lessons in the first. */
async function twoSubjects() {
  const first = await createCurriculum("published", {
    subject: { sortOrder: 0 },
  });
  const second = await createCurriculum("published", {
    subject: { sortOrder: 1 },
  });
  const later = await prisma.lesson.create({
    data: {
      topicId: first.topic.id,
      slug: "later",
      title: "Later",
      sortOrder: 1,
      gradeLevels: ["CLASS_1"],
      status: "published",
    },
  });
  return { first, second, later };
}

describe("the next lesson", () => {
  it("starts a new child on the first lesson of the first subject", async () => {
    const { first } = await twoSubjects();

    const { nextLesson } = await getHomeForChild(child);

    expect(nextLesson).toMatchObject({ id: first.lesson.id, completed: false });
  });

  it("stays in the subject the child played last", async () => {
    const { first, second } = await twoSubjects();
    await play(first.lesson.id, 1, true);
    await play(second.lesson.id, 2, false);

    const { nextLesson } = await getHomeForChild(child);

    expect(nextLesson?.id).toBe(second.lesson.id);
  });

  it("moves to another subject once the last one is finished", async () => {
    const { first, second, later } = await twoSubjects();
    await play(first.lesson.id, 1, true);
    await play(second.lesson.id, 2, true);

    const { nextLesson } = await getHomeForChild(child);

    expect(nextLesson?.id).toBe(later.id);
  });

  it("offers the lesson played longest ago when nothing is left", async () => {
    const { first, second, later } = await twoSubjects();
    await play(first.lesson.id, 3, true);
    await play(second.lesson.id, 1, true);
    await play(later.id, 2, true);

    const { nextLesson } = await getHomeForChild(child);

    expect(nextLesson).toMatchObject({ id: second.lesson.id, completed: true });
  });

  it("offers a different lesson once the offered one has been replayed", async () => {
    const { first, second, later } = await twoSubjects();
    await play(second.lesson.id, 1, true);
    await play(later.id, 2, true);
    await play(first.lesson.id, 3, true);

    await reportLessonStep(child, second.lesson.id, {
      step: "intro",
      completed: false,
    });
    const { nextLesson } = await getHomeForChild(child);

    expect(nextLesson).toMatchObject({ id: later.id, completed: true });
  });

  it("is the lesson the subject page marks as next", async () => {
    const { first, later } = await twoSubjects();
    await play(first.lesson.id, 1, true);

    const { nextLesson } = await getHomeForChild(child);
    const { topics } = await listSubjectLessonsForChild(
      child,
      first.subject.id,
    );
    const marked = topics
      .flatMap(({ lessons }) => lessons)
      .find(({ completed }) => !completed);

    expect(nextLesson?.id).toBe(later.id);
    expect(marked?.id).toBe(later.id);
  });
});

describe("what the home screen counts", () => {
  it("counts this child's finished lessons, not started ones or a sibling's", async () => {
    const { first, later } = await twoSubjects();
    const sibling = await createChild(child.parentId, {
      gradeLevel: "CLASS_1",
    });
    await play(first.lesson.id, 1, true);
    await play(later.id, 2, false);
    await play(later.id, 2, true, sibling.id);

    const { subjects } = await getHomeForChild(child);

    expect(
      subjects.map(({ lessonsTotal, lessonsDone }) => [
        lessonsTotal,
        lessonsDone,
      ]),
    ).toEqual([
      [2, 1],
      [1, 0],
    ]);
  });

  it.each(["topic", "lesson"] as const)(
    "lists a subject as empty when its only %s is not for this child",
    async (level) => {
      await createCurriculum("published", { [level]: { status: "draft" } });

      expect(await getHomeForChild(child)).toMatchObject({
        subjects: [{ lessonsTotal: 0, lessonsDone: 0 }],
        nextLesson: null,
      });
    },
  );

  it.each([
    ["a draft", { status: "draft" }],
    ["for another class", { gradeLevels: ["CLASS_3"] }],
  ] satisfies [string, Partial<Prisma.SubjectUncheckedCreateInput>][])(
    "leaves out a subject that is %s",
    async (_, subject) => {
      await createCurriculum("published", { subject });

      expect((await getHomeForChild(child)).subjects).toEqual([]);
    },
  );

  it.each([
    ["published", "CLASS_1", true],
    ["draft", "CLASS_1", false],
    ["published", "CLASS_2", false],
  ] as const)(
    "for a %s story tagged %s, hasStories is %s",
    async (status, gradeLevel, expected) => {
      await prisma.story.create({
        data: {
          slug: "a-story",
          title: "A story",
          theme: "kindness",
          gradeLevels: [gradeLevel],
          status: status satisfies ContentStatus,
        },
      });

      expect((await getHomeForChild(child)).hasStories).toBe(expected);
    },
  );
});
