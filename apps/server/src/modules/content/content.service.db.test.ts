import type { ChildProfile, Prisma } from "@kidlearn/db";
import {
  type QuizDifficulty,
  validDragDrop,
  validExplainer,
  validMcq,
  validMcqWithoutAudio,
} from "@kidlearn/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  type Curriculum,
  createChild,
  createCurriculum,
  createParent,
} from "../../shared/testing/factories.js";
import { recordQuizResponses } from "../progress/lesson-progress.service.js";
import {
  getLessonForChild,
  getLessonForPreview,
  listLessonsForChild,
  listSubjectLessonsForChild,
  listSubjectsForChild,
} from "./content.service.js";

const log = { error: vi.fn(), warn: vi.fn() };

let child: ChildProfile;

beforeEach(async () => {
  const parent = await createParent();
  child = await createChild(parent.id, { gradeLevel: "CLASS_1" });
});

async function reach({ subject, topic, lesson }: Curriculum) {
  const detail = await getLessonForChild(child, lesson.id, log).then(
    () => true,
    () => false,
  );
  const inTopic = await listLessonsForChild(child, topic.id).then(
    (lessons) => lessons.some(({ id }) => id === lesson.id),
    () => false,
  );
  const inSubject = await listSubjectLessonsForChild(child, subject.id).then(
    ({ topics }) =>
      topics.some((group) => group.lessons.some(({ id }) => id === lesson.id)),
    () => false,
  );
  return { detail, inTopic, inSubject };
}

describe("the student visibility gate against Postgres", () => {
  it("serves a lesson whose whole chain is published for the child's grade", async () => {
    const curriculum = await createCurriculum();

    expect(await reach(curriculum)).toEqual({
      detail: true,
      inTopic: true,
      inSubject: true,
    });
  });

  it.each(["subject", "topic", "lesson"] as const)(
    "hides the lesson everywhere when its %s is a draft",
    async (level) => {
      const curriculum = await createCurriculum("published", {
        [level]: { status: "draft" },
      });

      expect(await reach(curriculum)).toEqual({
        detail: false,
        inTopic: false,
        inSubject: false,
      });
    },
  );

  it.each(["in_review", "approved", "rejected", "archived"] as const)(
    "treats %s as not published",
    async (status) => {
      const curriculum = await createCurriculum("published", {
        lesson: { status },
      });

      expect((await reach(curriculum)).detail).toBe(false);
    },
  );

  it.each(["subject", "topic", "lesson"] as const)(
    "hides the lesson when its %s is tagged for another grade",
    async (level) => {
      const curriculum = await createCurriculum("published", {
        [level]: { gradeLevels: ["CLASS_2"] },
      });

      expect((await reach(curriculum)).detail).toBe(false);
    },
  );

  it("lists no subject whose only lesson is a draft", async () => {
    const live = await createCurriculum();
    const dead = await createCurriculum("published", {
      lesson: { status: "draft" },
    });

    const ids = (await listSubjectsForChild(child)).map(({ id }) => id);

    expect(ids).toContain(live.subject.id);
    expect(ids).not.toContain(dead.subject.id);
  });
});

describe("a subject's look", () => {
  it("reaches the child, and an icon this version does not know becomes a book", async () => {
    const { subject, lesson } = await createCurriculum("published", {
      subject: { palette: { primary: "#E65100", broken: 3 }, icon: "abacus" },
    });
    const look = { palette: { primary: "#E65100" }, icon: "book" };

    expect(await listSubjectsForChild(child)).toMatchObject([look]);
    expect(await getLessonForChild(child, lesson.id, log)).toMatchObject({
      subject: { id: subject.id, ...look, mascot: null },
    });
  });

  it("does not open for a child of another class", async () => {
    const { subject } = await createCurriculum("published", {
      subject: { gradeLevels: ["CLASS_3"] },
    });

    await expect(
      listSubjectLessonsForChild(child, subject.id),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("holds only its own lessons", async () => {
    const mine = await createCurriculum();
    await createCurriculum();

    const { topics } = await listSubjectLessonsForChild(child, mine.subject.id);

    expect(topics.flatMap(({ lessons }) => lessons)).toMatchObject([
      { id: mine.lesson.id },
    ]);
  });
});

describe("finished marks on the subject screen", () => {
  async function isMarked({ subject }: Curriculum) {
    const { topics } = await listSubjectLessonsForChild(child, subject.id);
    return topics[0].lessons[0].completed;
  }

  it("marks a lesson this child finished, and keeps the mark through a replay", async () => {
    const curriculum = await createCurriculum();
    expect(await isMarked(curriculum)).toBe(false);

    await prisma.lessonProgress.create({
      data: {
        childId: child.id,
        lessonId: curriculum.lesson.id,
        currentStep: "intro",
        completedAt: new Date(),
      },
    });

    expect(await isMarked(curriculum)).toBe(true);
  });

  it("ignores a lesson only started, and one a sibling finished", async () => {
    const curriculum = await createCurriculum();
    const sibling = await createChild(child.parentId, {
      gradeLevel: "CLASS_1",
    });
    await prisma.lessonProgress.createMany({
      data: [
        {
          childId: child.id,
          lessonId: curriculum.lesson.id,
          currentStep: "quiz",
        },
        {
          childId: sibling.id,
          lessonId: curriculum.lesson.id,
          currentStep: "reward",
          completedAt: new Date(),
        },
      ],
    });

    expect(await isMarked(curriculum)).toBe(false);
  });
});

describe("lesson pictures on the subject screen", () => {
  const text = (en: string) => ({ en, bn: en });
  const example = (id: string) => ({
    id,
    layout: "example",
    title: text(id),
    body: text("Count them."),
  });
  const image = {
    url: "https://cdn.kidlearn.test/img/leaf.webp",
    kind: "image",
    alt: text("A leaf"),
  };
  const tenFrame = { kind: "ten-frame", frames: 1, filled: 5 };
  const labelled = {
    kind: "labelled-image",
    image,
    labels: [{ x: 0.5, y: 0.5, text: text("vein") }],
  };

  async function thumbnailOf(explainer: Prisma.InputJsonValue | undefined) {
    const { subject } = await createCurriculum("published", {
      lesson: { explainer },
    });
    const { topics } = await listSubjectLessonsForChild(child, subject.id);
    return topics[0].lessons[0].thumbnail;
  }

  function deck(card: Record<string, unknown>) {
    return {
      schemaVersion: 1,
      cards: [example("a"), { ...example("b"), ...card }, example("c")],
    } as Prisma.InputJsonValue;
  }

  it("takes the first card that shows something", async () => {
    expect(
      await thumbnailOf(deck({ layout: "diagram", diagram: tenFrame })),
    ).toEqual({ kind: "diagram", diagram: tenFrame });
    expect(await thumbnailOf(deck({ layout: "image-top", image }))).toEqual({
      kind: "image",
      image,
    });
  });

  it("sends a labelled picture without its callouts", async () => {
    expect(
      await thumbnailOf(deck({ layout: "diagram", diagram: labelled })),
    ).toEqual({ kind: "image", image });
  });

  it("lists a lesson with no picture, no explainer or an unreadable one", async () => {
    expect(await thumbnailOf(deck({}))).toBeNull();
    expect(await thumbnailOf(undefined)).toBeNull();
    expect(await thumbnailOf({ cards: "broken" })).toBeNull();
  });
});

describe("relations loaded with include carry their own gate", () => {
  async function lessonWith(status: {
    activity: "draft" | "published";
    quiz: "draft" | "published";
  }) {
    const activity = await prisma.activity.create({
      data: {
        type: "drag_drop",
        definition: validDragDrop,
        status: status.activity,
      },
    });
    const quiz = await prisma.quiz.create({
      data: {
        status: status.quiz,
        questions: {
          create: { format: "mcq", definition: validMcq, sortOrder: 0 },
        },
      },
    });
    return createCurriculum("published", {
      lesson: { activityId: activity.id, quizId: quiz.id },
    });
  }

  it("serves a published activity and quiz", async () => {
    const { lesson } = await lessonWith({
      activity: "published",
      quiz: "published",
    });

    const detail = await getLessonForChild(child, lesson.id, log);

    expect(detail.activity?.type).toBe("drag_drop");
    expect(detail.quiz?.questions).toHaveLength(1);
  });

  it("omits a draft activity and a draft quiz from a published lesson", async () => {
    const { lesson } = await lessonWith({ activity: "draft", quiz: "draft" });

    const detail = await getLessonForChild(child, lesson.id, log);

    expect(detail.activity).toBeNull();
    expect(detail.quiz).toBeNull();
  });
});

describe("the lesson explainer (spec 44)", () => {
  it("serves a published lesson's explainer cards", async () => {
    const { lesson } = await createCurriculum("published", {
      lesson: { explainer: validExplainer },
    });

    const detail = await getLessonForChild(child, lesson.id, log);

    expect(detail.explainer).toEqual(validExplainer);
  });

  it("serves null for a lesson that has none", async () => {
    const { lesson } = await createCurriculum();

    const detail = await getLessonForChild(child, lesson.id, log);

    expect(detail.explainer).toBeNull();
  });

  it("serves null and logs for a stored explainer that no longer parses", async () => {
    log.error.mockClear();
    const { lesson } = await createCurriculum("published", {
      lesson: { explainer: { schemaVersion: 1, cards: [] } },
    });

    const detail = await getLessonForChild(child, lesson.id, log);

    expect(detail.explainer).toBeNull();
    expect(log.error).toHaveBeenCalledWith(
      expect.objectContaining({ lessonId: lesson.id }),
      expect.stringContaining("explainer"),
    );
  });
});

describe("the served mix (spec 48)", () => {
  const TIERS: readonly QuizDifficulty[] = [
    ...Array<QuizDifficulty>(3).fill("easy"),
    ...Array<QuizDifficulty>(3).fill("medium"),
    ...Array<QuizDifficulty>(2).fill("hard"),
  ];

  /** A published Class 1 lesson whose quiz is a pool of 8: three easy, three medium, two hard. */
  async function lessonWithPool() {
    const quiz = await prisma.quiz.create({
      data: {
        status: "published",
        questions: {
          create: TIERS.map((difficulty, sortOrder) => ({
            format: "mcq",
            definition: { ...validMcqWithoutAudio, difficulty },
            sortOrder,
          })),
        },
      },
      include: { questions: true },
    });
    const curriculum = await createCurriculum("published", {
      lesson: { quizId: quiz.id },
    });
    return { ...curriculum, quiz };
  }

  /** `answered` responses in `topicId`'s subject, `correct` of them right first time. */
  async function history(topicId: string, answered: number, correct: number) {
    const quiz = await prisma.quiz.create({
      data: {
        status: "published",
        questions: {
          create: { format: "mcq", definition: validMcq, sortOrder: 0 },
        },
      },
      include: { questions: true },
    });
    await prisma.lesson.create({
      data: {
        topicId,
        slug: `history-${quiz.id}`,
        title: "Earlier lesson",
        gradeLevels: ["CLASS_1"],
        status: "published",
        quizId: quiz.id,
      },
    });
    const questionId = quiz.questions[0]?.id ?? "";
    await prisma.quizResponse.createMany({
      data: Array.from({ length: answered }, (_, index) => ({
        childId: child.id,
        questionId,
        answer: "apple",
        isCorrect: index < correct,
      })),
    });
  }

  function tierOf(
    questionId: string,
    quiz: { questions: { id: string; sortOrder: number }[] },
  ) {
    const sortOrder = quiz.questions.find(
      (q) => q.id === questionId,
    )?.sortOrder;
    return sortOrder === undefined ? undefined : TIERS[sortOrder];
  }

  it("serves a Class 1 child with no history the default mix of 5 from a pool of 8", async () => {
    const { lesson, quiz } = await lessonWithPool();

    const detail = await getLessonForChild(child, lesson.id, log);
    const ids = detail.quiz?.questions.map(({ id }) => id) ?? [];

    expect(ids).toHaveLength(5);
    expect(ids.map((id) => tierOf(id, quiz))).toEqual([
      "easy",
      "medium",
      "medium",
      "medium",
      "hard",
    ]);
    const serving = await prisma.quizServing.findUniqueOrThrow({
      where: { childId_quizId: { childId: child.id, quizId: quiz.id } },
    });
    expect(serving.band).toBe("default");
    expect(serving.questionIds).toEqual(ids);
  });

  it("serves an easy-heavy set after low accuracy in the same subject, ignoring other subjects", async () => {
    const { lesson, quiz, topic } = await lessonWithPool();
    await history(topic.id, 10, 3);
    const elsewhere = await createCurriculum();
    await history(elsewhere.topic.id, 10, 10);

    const detail = await getLessonForChild(child, lesson.id, log);
    const tiers = detail.quiz?.questions.map(({ id }) => tierOf(id, quiz));

    expect(tiers).toEqual(["easy", "easy", "easy", "medium", "medium"]);
  });

  it("serves the same questions on reload", async () => {
    const { lesson } = await lessonWithPool();

    const first = await getLessonForChild(child, lesson.id, log);
    const again = await getLessonForChild(child, lesson.id, log);

    expect(again.quiz?.questions.map(({ id }) => id)).toEqual(
      first.quiz?.questions.map(({ id }) => id),
    );
    expect(await prisma.quizServing.count()).toBe(1);
  });

  it("agrees on one set when the lesson is opened twice at once", async () => {
    const { lesson } = await lessonWithPool();

    const [a, b] = await Promise.all([
      getLessonForChild(child, lesson.id, log),
      getLessonForChild(child, lesson.id, log),
    ]);

    expect(a.quiz?.questions.map(({ id }) => id)).toEqual(
      b.quiz?.questions.map(({ id }) => id),
    );
  });

  it("replaces a serving that holds a question no longer in the quiz", async () => {
    const { lesson, quiz } = await lessonWithPool();
    await prisma.quizServing.create({
      data: {
        childId: child.id,
        quizId: quiz.id,
        questionIds: ["gone"],
        band: "default",
      },
    });

    const detail = await getLessonForChild(child, lesson.id, log);

    expect(detail.quiz?.questions).toHaveLength(5);
    expect(detail.quiz?.questions.map(({ id }) => id)).not.toContain("gone");
  });

  it("scores out of the served count, refuses an unserved id, and serves afresh after submission", async () => {
    const { lesson, quiz } = await lessonWithPool();
    const served =
      (await getLessonForChild(child, lesson.id, log)).quiz?.questions.map(
        ({ id }) => id,
      ) ?? [];
    const unserved = quiz.questions.find(({ id }) => !served.includes(id));
    if (unserved === undefined)
      throw new Error("pool should exceed the serve size");

    await expect(
      recordQuizResponses(
        child,
        quiz.id,
        {
          responses: [
            {
              questionId: unserved.id,
              answer: "ball",
              attempts: 1,
              hintsUsed: 0,
            },
          ],
        },
        log,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(await prisma.quizResponse.count()).toBe(0);

    const score = await recordQuizResponses(
      child,
      quiz.id,
      {
        responses: served.map((questionId, index) => ({
          questionId,
          answer: index === 0 ? "ball" : "run",
          attempts: 1,
          hintsUsed: 0,
        })),
      },
      log,
    );

    expect(score).toMatchObject({
      correctCount: 1,
      totalQuestions: 5,
      score: 20,
    });
    expect(await prisma.quizServing.count()).toBe(0);

    await getLessonForChild(child, lesson.id, log);
    expect(await prisma.quizServing.count()).toBe(1);
  });

  it("serves a reviewer's preview the whole pool and stores no serving", async () => {
    const { lesson } = await lessonWithPool();

    const detail = await getLessonForPreview(lesson.id, "en", log);

    expect(detail.quiz?.questions).toHaveLength(8);
    expect(await prisma.quizServing.count()).toBe(0);
  });

  it("deletes a child's servings with the child (FR-PROF-06)", async () => {
    const { lesson } = await lessonWithPool();
    await getLessonForChild(child, lesson.id, log);

    await prisma.childProfile.delete({ where: { id: child.id } });

    expect(await prisma.quizServing.count()).toBe(0);
  });
});
