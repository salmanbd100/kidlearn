import type { ChildProfile } from "@kidlearn/db";
import { validMcq } from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  createChild,
  createCurriculum,
  createParent,
} from "../../shared/testing/factories.js";
import * as achievements from "../rewards/achievement.service.js";
import {
  completeLesson,
  recordQuizResponses,
  reportLessonStep,
} from "./lesson-progress.service.js";

// Whether a failed grant rolls the completion back, and whether a repeated submission writes twice, only a real transaction shows.

let child: ChildProfile;
const log = { error: vi.fn(), warn: vi.fn() };

beforeEach(async () => {
  child = await createChild((await createParent()).id);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function playToActivity(lessonId: string) {
  for (const step of ["intro", "explain", "activity"] as const) {
    await reportLessonStep(child, lessonId, { step, completed: false });
  }
}

describe("completeLesson against Postgres", () => {
  it("records nothing when the grant fails, so the retry is paid", async () => {
    const { lesson } = await createCurriculum();
    await playToActivity(lesson.id);
    vi.spyOn(achievements, "findNewlyEarnedBadges").mockRejectedValueOnce(
      new Error("connection lost"),
    );

    await expect(completeLesson(child, lesson.id)).rejects.toThrow(
      "connection lost",
    );
    const afterFailure = await prisma.lessonProgress.findFirstOrThrow({
      where: { childId: child.id },
    });
    expect(afterFailure.completedAt).toBeNull();

    const retried = await completeLesson(child, lesson.id);
    expect(retried.starsEarned).toBeGreaterThan(0);
  });

  it("pays a run finished by a step report that never reached the grant", async () => {
    const { lesson } = await createCurriculum();
    await playToActivity(lesson.id);
    await reportLessonStep(child, lesson.id, {
      step: "quiz",
      completed: false,
    });
    await reportLessonStep(child, lesson.id, {
      step: "reward",
      completed: true,
    });

    const rewards = await completeLesson(child, lesson.id);

    expect(rewards.starsEarned).toBeGreaterThan(0);
  });

  /** A day-3 streak, a badge for it and a character for the stars: everything a completion can hand out. */
  async function createEverythingToEarn() {
    const yesterday = new Date();
    yesterday.setUTCHours(0, 0, 0, 0);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    vi.useFakeTimers({ toFake: ["Date"] });
    // Noon UTC, so the local day in `APP_TIMEZONE` is the UTC one.
    vi.setSystemTime(new Date(yesterday.getTime() + 36 * 60 * 60 * 1000));
    await prisma.streak.create({
      data: {
        childId: child.id,
        current: 2,
        longest: 2,
        lastActivityDate: yesterday,
      },
    });
    await prisma.badge.create({
      data: {
        slug: "three-days",
        name: "Three days",
        ruleType: "streak_days",
        rule: { days: 3 },
        status: "published",
      },
    });
    await prisma.character.create({
      data: {
        slug: "mia",
        name: "Mia",
        unlockRule: { stars: 1 },
        status: "published",
      },
    });
  }

  async function writtenRows() {
    return {
      ledger: await prisma.rewardLedger.count(),
      characters: await prisma.childCharacter.count(),
      events: await prisma.sessionEvent.count(),
      progress: await prisma.lessonProgress.findMany(),
      streak: await prisma.streak.findMany(),
    };
  }

  it("answers a repeated completion with the first one's reward and writes nothing", async () => {
    await createEverythingToEarn();
    const { lesson } = await createCurriculum();
    await playToActivity(lesson.id);

    const first = await completeLesson(child, lesson.id);
    const afterFirst = await writtenRows();
    const repeat = await completeLesson(child, lesson.id);

    expect(first).toMatchObject({
      starsEarned: 2,
      coinsEarned: 5,
      newBadges: [{ slug: "three-days" }],
      newCharacters: [{ slug: "mia" }],
      streak: { current: 3, milestone: 3 },
    });
    expect(repeat).toEqual(first);
    expect(await writtenRows()).toEqual(afterFirst);
  });

  it("gives two completions racing each other the same reward, paid once", async () => {
    const { lesson } = await createCurriculum();
    await playToActivity(lesson.id);

    const [a, b] = await Promise.all([
      completeLesson(child, lesson.id),
      completeLesson(child, lesson.id),
    ]);

    expect(a.starsEarned).toBe(2);
    expect(a).toEqual(b);
    expect(a.totals).toEqual({ stars: 2, coins: 5 });
  });

  it("pays nothing for re-posting a finished lesson on a later day", async () => {
    await createEverythingToEarn();
    const { lesson } = await createCurriculum();
    await playToActivity(lesson.id);
    await completeLesson(child, lesson.id);
    const afterFirst = await writtenRows();

    vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
    const later = await completeLesson(child, lesson.id);

    expect(later.totals).toEqual({ stars: 2, coins: 5 });
    expect(await writtenRows()).toEqual(afterFirst);
  });

  it("answers a repeated replay with the replay's nothing, not the first run's stars", async () => {
    const { lesson } = await createCurriculum();
    await playToActivity(lesson.id);
    await completeLesson(child, lesson.id);
    await playToActivity(lesson.id);

    const replay = await completeLesson(child, lesson.id);
    const repeat = await completeLesson(child, lesson.id);

    expect(replay).toMatchObject({ starsEarned: 0, coinsEarned: 0 });
    expect(repeat).toEqual(replay);
  });

  it("keeps another lesson's reward out of a repeat", async () => {
    const first = await createCurriculum();
    const second = await createCurriculum();
    await playToActivity(first.lesson.id);
    await completeLesson(child, first.lesson.id);
    await playToActivity(second.lesson.id);
    await completeLesson(child, second.lesson.id);

    const repeat = await completeLesson(child, second.lesson.id);

    expect(repeat).toMatchObject({
      starsEarned: 2,
      coinsEarned: 0,
      totals: { stars: 4, coins: 5 },
    });
  });
});

describe("recordQuizResponses against Postgres", () => {
  async function createServedQuiz() {
    const quiz = await prisma.quiz.create({
      data: {
        status: "published",
        questions: {
          create: [0, 1, 2].map((sortOrder) => ({
            format: "mcq",
            definition: validMcq,
            sortOrder,
          })),
        },
      },
      include: { questions: { orderBy: { sortOrder: "asc" } } },
    });
    await createCurriculum("published", { lesson: { quizId: quiz.id } });
    // Two of the three, so scoring a repeat over the whole pool would show.
    const served = quiz.questions.slice(0, 2);
    await prisma.quizServing.create({
      data: {
        childId: child.id,
        quizId: quiz.id,
        band: "default",
        questionIds: served.map(({ id }) => id),
      },
    });
    const submit = {
      responses: served.map(({ id }) => ({
        questionId: id,
        answer: validMcq.correctOptionId,
        attempts: 1,
        hintsUsed: 0,
      })),
    };
    return { quiz, submit };
  }

  it("answers a repeated submission with the first one's score and stores it once", async () => {
    const { quiz, submit } = await createServedQuiz();

    const first = await recordQuizResponses(child, quiz.id, submit, log);
    const repeat = await recordQuizResponses(child, quiz.id, submit, log);

    expect(repeat).toEqual(first);
    expect(await prisma.quizResponse.count()).toBe(2);
  });

  it("stores two copies of one submission racing each other once", async () => {
    const { quiz, submit } = await createServedQuiz();

    const [a, b] = await Promise.all([
      recordQuizResponses(child, quiz.id, submit, log),
      recordQuizResponses(child, quiz.id, submit, log),
    ]);

    expect(a).toEqual(b);
    expect(await prisma.quizResponse.count()).toBe(2);
  });

  it("stores the same answers again once the quiz has been served again", async () => {
    const { quiz, submit } = await createServedQuiz();
    await recordQuizResponses(child, quiz.id, submit, log);
    await prisma.quizServing.create({
      data: {
        childId: child.id,
        quizId: quiz.id,
        band: "default",
        questionIds: submit.responses.map(({ questionId }) => questionId),
      },
    });

    await recordQuizResponses(child, quiz.id, submit, log);

    expect(await prisma.quizResponse.count()).toBe(4);
  });
});
