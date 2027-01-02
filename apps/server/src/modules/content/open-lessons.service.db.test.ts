import type { GradeLevel } from "@kidlearn/db";
import {
  LessonDetailResponseSchema,
  OpenLessonListResponseSchema,
  validDragDrop,
  validExplainer,
  validMcqWithoutAudio,
} from "@kidlearn/types";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import { assertContract } from "../../openapi/assert-contract.js";
import {
  type Curriculum,
  createCurriculum,
} from "../../shared/testing/factories.js";
import {
  cachedOpenLessons,
  getOpenLesson,
  listOpenLessons,
} from "./open-lessons.service.js";

const log = { error: vi.fn(), warn: vi.fn() };

function addLesson(
  topicId: string,
  slug: string,
  sortOrder: number,
  gradeLevels: GradeLevel[] = ["CLASS_1"],
) {
  return prisma.lesson.create({
    data: {
      topicId,
      slug,
      title: slug,
      gradeLevels,
      sortOrder,
      status: "published",
    },
  });
}

async function listed(gradeLevel: GradeLevel, { subject }: Curriculum) {
  const classes = await listOpenLessons("en");
  return classes
    .find((entry) => entry.gradeLevel === gradeLevel)
    ?.subjects.find(({ id }) => id === subject.id)
    ?.lessons.map(({ id }) => id);
}

function opens(lessonId: string): Promise<boolean> {
  return getOpenLesson(lessonId, "en", log).then(
    () => true,
    (error: { statusCode?: number }) => {
      expect(error.statusCode).toBe(404);
      return false;
    },
  );
}

describe("open lessons (FR-SITE-06)", () => {
  it("opens the first two lessons of a subject, and refuses the third", async () => {
    const curriculum = await createCurriculum();
    const third = await addLesson(curriculum.topic.id, "third", 3);
    const second = await addLesson(curriculum.topic.id, "second", 2);

    expect(await listed("CLASS_1", curriculum)).toEqual([
      curriculum.lesson.id,
      second.id,
    ]);
    expect(await opens(second.id)).toBe(true);
    expect(await opens(third.id)).toBe(false);
  });

  it.each(["subject", "topic", "lesson"] as const)(
    "never opens a lesson whose %s is a draft",
    async (level) => {
      const curriculum = await createCurriculum("published", {
        [level]: { status: "draft" },
      });

      expect((await listed("CLASS_1", curriculum)) ?? []).toEqual([]);
      expect(await opens(curriculum.lesson.id)).toBe(false);
    },
  );

  it("does not count a draft as one of the two", async () => {
    const curriculum = await createCurriculum("published", {
      lesson: { status: "draft" },
    });
    const second = await addLesson(curriculum.topic.id, "second", 2);
    const third = await addLesson(curriculum.topic.id, "third", 3);

    expect(await listed("CLASS_1", curriculum)).toEqual([second.id, third.id]);
  });

  it("counts each class on its own", async () => {
    const both: GradeLevel[] = ["CLASS_1", "CLASS_2"];
    const curriculum = await createCurriculum("published", {
      subject: { gradeLevels: both },
      topic: { gradeLevels: both },
    });
    await addLesson(curriculum.topic.id, "second", 2);
    const shared = await addLesson(curriculum.topic.id, "shared", 3, both);

    expect(await listed("CLASS_1", curriculum)).not.toContain(shared.id);
    expect(await listed("CLASS_2", curriculum)).toEqual([shared.id]);
    // Third for Class 1, but first for Class 2.
    expect(await opens(shared.id)).toBe(true);
  });

  it("lists a subject with nothing to open, so the page can say it is coming", async () => {
    const curriculum = await createCurriculum("published", {
      lesson: { status: "draft" },
    });

    expect(await listed("CLASS_1", curriculum)).toEqual([]);
    expect(await listed("CLASS_2", curriculum)).toBeUndefined();
  });

  it("leaves out a draft activity and a draft quiz", async () => {
    const activity = await prisma.activity.create({
      data: { type: "drag_drop", definition: validDragDrop, status: "draft" },
    });
    const quiz = await prisma.quiz.create({
      data: {
        status: "draft",
        questions: {
          create: {
            format: "mcq",
            definition: validMcqWithoutAudio,
            sortOrder: 0,
          },
        },
      },
    });
    const { lesson } = await createCurriculum("published", {
      lesson: { activityId: activity.id, quizId: quiz.id },
    });

    const detail = await getOpenLesson(lesson.id, "en", log);

    expect(detail.activity).toBeNull();
    expect(detail.quiz).toBeNull();
  });

  it("answers in the language asked for, and keeps the contract", async () => {
    const { subject, lesson } = await createCurriculum("published", {
      subject: {
        translations: { create: { language: "bn", name: "গণিত" } },
      },
      lesson: {
        explainer: validExplainer,
        translations: {
          create: [
            { language: "en", title: "Counting", introScript: "Hi!" },
            { language: "bn", title: "গোনা", introScript: "হ্যালো!" },
          ],
        },
      },
    });

    const classes = await listOpenLessons("bn");
    const detail = await getOpenLesson(lesson.id, "bn", log);

    const found = classes[0]?.subjects.find(({ id }) => id === subject.id);
    expect(found?.name).toBe("গণিত");
    expect(found?.lessons[0]?.title).toBe("গোনা");
    expect(detail.title).toBe("গোনা");
    // The real rows, not a fixture: the schemas are strict, so a field added by accident fails here.
    assertContract(
      OpenLessonListResponseSchema,
      { data: { classes } },
      "GET /api/open-lessons",
    );
    assertContract(
      LessonDetailResponseSchema,
      { data: { lesson: detail } },
      "GET /api/open-lessons/{id}",
    );
  });

  it("refuses an id that does not exist", async () => {
    expect(await opens("00000000-0000-4000-8000-000000000000")).toBe(false);
  });

  it("serves every visitor the same mix, and stores nothing", async () => {
    const quiz = await prisma.quiz.create({
      data: {
        status: "published",
        questions: {
          create: Array.from({ length: 12 }, (_, sortOrder) => ({
            format: "mcq" as const,
            definition: validMcqWithoutAudio,
            sortOrder,
          })),
        },
      },
    });
    const { lesson } = await createCurriculum("published", {
      lesson: { quizId: quiz.id },
    });

    const first = await getOpenLesson(lesson.id, "en", log);
    const again = await getOpenLesson(lesson.id, "en", log);

    expect(first.quiz?.questions.length).toBeLessThan(12);
    expect(again.quiz).toEqual(first.quiz);
    expect(await prisma.quizServing.count({ where: { quizId: quiz.id } })).toBe(
      0,
    );
  });
});

describe("the kept list", () => {
  afterEach(() => vi.useRealTimers());

  it("shares one read for a minute, and never delays closing a lesson", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { subject, lesson } = await createCurriculum();
    const count = (classes: Awaited<ReturnType<typeof listOpenLessons>>) =>
      classes[0]?.subjects.find(({ id }) => id === subject.id)?.lessons.length;

    const first = cachedOpenLessons("en");
    expect(cachedOpenLessons("en")).toBe(first);
    expect(cachedOpenLessons("bn")).not.toBe(first);
    expect(count(await first)).toBe(1);

    await prisma.lesson.update({
      where: { id: lesson.id },
      data: { status: "draft" },
    });
    expect(count(await cachedOpenLessons("en"))).toBe(1);
    expect(await opens(lesson.id)).toBe(false);

    vi.setSystemTime(Date.now() + 60_001);
    expect(count(await cachedOpenLessons("en"))).toBe(0);
  });

  it("does not keep a failed read", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 10 * 60_000);
    const broken = vi
      .spyOn(prisma.subject, "findMany")
      .mockRejectedValue(new Error("database is away"));
    await expect(cachedOpenLessons("en")).rejects.toThrow("away");
    broken.mockRestore();

    await expect(cachedOpenLessons("en")).resolves.toHaveLength(5);
  });
});
