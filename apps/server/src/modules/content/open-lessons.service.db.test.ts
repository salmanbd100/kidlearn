import type { GradeLevel } from "@kidlearn/db";
import { validMcqWithoutAudio } from "@kidlearn/types";
import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  type Curriculum,
  createCurriculum,
} from "../../shared/testing/factories.js";
import { getOpenLesson, listOpenLessons } from "./open-lessons.service.js";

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
