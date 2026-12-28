import type { ChildProfile } from "@kidlearn/db";
import { Prisma } from "@kidlearn/db";
import { validMcqWithHints } from "@kidlearn/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  createChild,
  createCurriculum,
  createParent,
} from "../../shared/testing/factories.js";
import { recordQuizResponses } from "../progress/lesson-progress.service.js";
import { grantLessonCompletion } from "./reward.service.js";

// The once-only grant (FR-GAM-01..02) rests on the unique index on `(childId, rewardType, sourceType, sourceId)`
// and a Serializable transaction; these run the grant against both.

let child: ChildProfile;

beforeEach(async () => {
  const parent = await createParent();
  child = await createChild(parent.id);
});

function ledger() {
  return prisma.rewardLedger.findMany({
    where: { childId: child.id },
    select: {
      rewardType: true,
      sourceType: true,
      sourceId: true,
      amount: true,
    },
    orderBy: [{ rewardType: "asc" }, { sourceType: "asc" }],
  });
}

describe("grantLessonCompletion against Postgres", () => {
  it("pays a replayed lesson nothing the second time", async () => {
    const { lesson } = await createCurriculum();

    const first = await grantLessonCompletion(child, lesson.id);
    const afterFirst = await ledger();
    const second = await grantLessonCompletion(child, lesson.id);

    expect(first.starsEarned).toBeGreaterThan(0);
    expect(second.starsEarned).toBe(0);
    expect(second.coinsEarned).toBe(0);
    expect(await ledger()).toEqual(afterFirst);
  });

  it("pays a double tap once — two grants racing write one set of rows", async () => {
    const { lesson } = await createCurriculum();

    const [a, b] = await Promise.all([
      grantLessonCompletion(child, lesson.id),
      grantLessonCompletion(child, lesson.id),
    ]);

    const rows = await ledger();
    const keys = rows.map(
      (row) => `${row.rewardType}|${row.sourceType}|${row.sourceId}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
    // Exactly one side was paid; the other saw the first's rows.
    expect([a.starsEarned, b.starsEarned].filter((n) => n > 0)).toHaveLength(1);
    expect(a.totals).toEqual(b.totals);
  });

  it("grants the day's activity coin once across two lessons", async () => {
    const first = await createCurriculum();
    const second = await createCurriculum();

    await grantLessonCompletion(child, first.lesson.id);
    await grantLessonCompletion(child, second.lesson.id);

    const daily = (await ledger()).filter(
      (row) => row.sourceType === "daily_activity",
    );
    expect(daily).toHaveLength(1);
  });

  it("pays 2 first time, 1 for an unaided second go and 0 for a hinted one, once", async () => {
    const quiz = await prisma.quiz.create({
      data: {
        status: "published",
        questions: {
          create: [0, 1, 2].map((sortOrder) => ({
            format: "mcq",
            definition: validMcqWithHints,
            sortOrder,
          })),
        },
      },
      include: { questions: { orderBy: { sortOrder: "asc" } } },
    });
    const { lesson } = await createCurriculum("published", {
      lesson: { quizId: quiz.id },
    });
    const taps = [
      { attempts: 1, hintsUsed: 0 },
      { attempts: 2, hintsUsed: 0 },
      { attempts: 2, hintsUsed: 1 },
    ];
    const submit = {
      responses: quiz.questions.map((question, index) => ({
        questionId: question.id,
        answer: validMcqWithHints.correctOptionId,
        ...taps[index],
      })),
    };
    const log = { error: vi.fn(), warn: vi.fn() };

    const score = await recordQuizResponses(child, quiz.id, submit, log);
    await grantLessonCompletion(child, lesson.id);
    await grantLessonCompletion(child, lesson.id);

    // The score still counts first-time answers only.
    expect(score.correctCount).toBe(1);
    const stored = await prisma.quizResponse.findMany({
      where: { childId: child.id },
      orderBy: { question: { sortOrder: "asc" } },
      select: { isCorrect: true, hintsUsed: true },
    });
    expect(stored).toEqual([
      { isCorrect: true, hintsUsed: 0 },
      { isCorrect: false, hintsUsed: 0 },
      { isCorrect: false, hintsUsed: 1 },
    ]);
    const quizCoins = (await ledger()).filter(
      (row) => row.sourceType === "quiz_correct_answers",
    );
    expect(quizCoins).toEqual([
      expect.objectContaining({ rewardType: "coin", amount: 3 }),
    ]);
  });

  it("pays the latest served set only, when the quiz is answered twice before the reward", async () => {
    const quiz = await prisma.quiz.create({
      data: {
        status: "published",
        questions: {
          create: [0, 1, 2].map((sortOrder) => ({
            format: "mcq",
            definition: validMcqWithHints,
            sortOrder,
          })),
        },
      },
      include: { questions: { orderBy: { sortOrder: "asc" } } },
    });
    const { lesson } = await createCurriculum("published", {
      lesson: { quizId: quiz.id },
    });
    const ids = quiz.questions.map((question) => question.id);
    const log = { error: vi.fn(), warn: vi.fn() };

    for (const questionIds of [ids.slice(0, 2), ids.slice(1)]) {
      await prisma.quizServing.create({
        data: {
          childId: child.id,
          quizId: quiz.id,
          questionIds,
          band: "default",
        },
      });
      await recordQuizResponses(
        child,
        quiz.id,
        {
          responses: questionIds.map((questionId) => ({
            questionId,
            answer: validMcqWithHints.correctOptionId,
            attempts: 1,
            hintsUsed: 0,
          })),
        },
        log,
      );
    }
    await grantLessonCompletion(child, lesson.id);

    // Two questions of 2 coins, not the three distinct ones answered across both sets.
    expect(
      (await ledger()).filter(
        (row) => row.sourceType === "quiz_correct_answers",
      ),
    ).toEqual([expect.objectContaining({ amount: 4 })]);
  });

  it("is backed by the index itself, not only by the service's read", async () => {
    const row = {
      childId: child.id,
      rewardType: "star" as const,
      amount: 1,
      sourceType: "lesson_completion",
      sourceId: "lesson-x",
    };
    await prisma.rewardLedger.create({ data: row });

    const duplicate = await prisma.rewardLedger
      .create({ data: row })
      .catch((error: unknown) => error);

    expect(duplicate).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((duplicate as Prisma.PrismaClientKnownRequestError).code).toBe(
      "P2002",
    );
  });
});
