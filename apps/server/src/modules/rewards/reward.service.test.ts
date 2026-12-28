import { validMatchPair, validMcq } from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import {
  type AnsweredQuestion,
  coinsForResponse,
  computeLessonGrants,
  type GrantInput,
  REWARD_RULES,
} from "./reward.service.js";

/** The grant table, tested where it is pure (no database, so none is stubbed); ledger behaviour is in `progress.routes.test.ts`. */

const LESSON_ID = "33333333-3333-4333-8333-333333333333";
const LOCAL_DATE = "2026-08-15";

function input(overrides: Partial<GrantInput> = {}): GrantInput {
  return {
    lessonId: LESSON_ID,
    quizAttempted: false,
    quizCoins: 0,
    firstActivityOfDay: false,
    localDate: LOCAL_DATE,
    ...overrides,
  };
}

describe("computeLessonGrants", () => {
  it("grants two stars for finishing the lesson itself", () => {
    expect(computeLessonGrants(input())).toEqual([
      {
        rewardType: "star",
        amount: 2,
        sourceType: "lesson_completion",
        sourceId: LESSON_ID,
      },
    ]);
  });

  it("adds a star for a quiz that was attempted at all", () => {
    const specs = computeLessonGrants(input({ quizAttempted: true }));

    // Attempted, not passed: with no quiz fail state this star is for turning up.
    expect(specs).toContainEqual({
      rewardType: "star",
      amount: REWARD_RULES.quizCompletionStars,
      sourceType: "quiz_completion",
      sourceId: LESSON_ID,
    });
  });

  it("grants the quiz's coins in one row", () => {
    const specs = computeLessonGrants(
      input({ quizAttempted: true, quizCoins: 6 }),
    );

    expect(specs).toContainEqual({
      rewardType: "coin",
      amount: 6,
      sourceType: "quiz_correct_answers",
      sourceId: LESSON_ID,
    });
    // One row for the whole quiz, so the grant has a stable id to be unique on.
    expect(
      specs.filter((spec) => spec.sourceType === "quiz_correct_answers"),
    ).toHaveLength(1);
  });

  it("grants no coin row when no answer earned a coin", () => {
    const specs = computeLessonGrants(
      input({ quizAttempted: true, quizCoins: 0 }),
    );

    // A zero-amount row would sit in the ledger claiming a grant happened, and
    // would then block the real one on a later replay through the unique index.
    expect(
      specs.some((spec) => spec.sourceType === "quiz_correct_answers"),
    ).toBe(false);
  });

  it("grants five coins for the first activity of the day, keyed on the local date", () => {
    const specs = computeLessonGrants(input({ firstActivityOfDay: true }));

    expect(specs).toContainEqual({
      rewardType: "coin",
      amount: REWARD_RULES.firstActivityOfDayCoins,
      sourceType: "daily_activity",
      // The date is the idempotency key: "once a day" becomes the same unique
      // constraint as "once a lesson".
      sourceId: LOCAL_DATE,
    });
  });

  it("omits the daily grant on a second lesson the same day", () => {
    const specs = computeLessonGrants(input({ firstActivityOfDay: false }));

    expect(specs.some((spec) => spec.sourceType === "daily_activity")).toBe(
      false,
    );
  });

  it("grants everything at once on a full first run of the day", () => {
    const specs = computeLessonGrants(
      input({ quizAttempted: true, quizCoins: 8, firstActivityOfDay: true }),
    );

    const stars = specs
      .filter((spec) => spec.rewardType === "star")
      .reduce((total, spec) => total + spec.amount, 0);
    const coins = specs
      .filter((spec) => spec.rewardType === "coin")
      .reduce((total, spec) => total + spec.amount, 0);

    expect(stars).toBe(3);
    expect(coins).toBe(13);
  });

  it("always sets a sourceId, whatever the input", () => {
    // Postgres treats NULL as distinct in a unique index, so a grant without one
    // would sit outside the idempotency guard and pay out on every replay.
    const specs = computeLessonGrants(
      input({ quizAttempted: true, quizCoins: 4, firstActivityOfDay: true }),
    );

    for (const spec of specs) {
      expect(spec.sourceId).not.toBe("");
      expect(typeof spec.sourceId).toBe("string");
    }
  });

  it("produces the identical list for a replay of the same lesson", () => {
    // The unique index is what makes a replay free, and it can only do that if
    // this function is blind to how many times the lesson has been played.
    const first = computeLessonGrants(
      input({ quizAttempted: true, quizCoins: 4 }),
    );
    const second = computeLessonGrants(
      input({ quizAttempted: true, quizCoins: 4 }),
    );

    expect(second).toEqual(first);
  });
});

describe("coinsForResponse (FR-QUIZ-09)", () => {
  function response(
    overrides: Partial<AnsweredQuestion> = {},
  ): AnsweredQuestion {
    return {
      definition: validMcq,
      answer: "apple",
      isCorrect: false,
      attempts: 2,
      hintsUsed: 0,
      ...overrides,
    };
  }

  it("pays two coins for an answer right first time", () => {
    expect(coinsForResponse(response({ isCorrect: true, attempts: 1 }))).toBe(
      2,
    );
  });

  it("pays one coin for an unaided second attempt", () => {
    expect(coinsForResponse(response())).toBe(1);
  });

  it("pays a second attempt at a pairing question the same way", () => {
    expect(
      coinsForResponse(
        response({
          definition: validMatchPair,
          answer: { pairs: validMatchPair.correctPairs },
        }),
      ),
    ).toBe(1);
  });

  it.each([
    ["a hint was opened", { hintsUsed: 1 }],
    ["both hints were opened", { hintsUsed: 2 }],
    ["it took three attempts", { attempts: 3 }],
    ["the stored answer is wrong", { answer: "leaf" }],
    // A client can send `attempts: 1` with a wrong answer; only a second attempt is worth a retry coin.
    ["a first attempt was wrong", { attempts: 1, answer: "leaf" }],
    ["the question no longer parses", { definition: { type: "mcq" } }],
    ["the stored answer is not an answer", { answer: null }],
  ])("pays nothing when %s", (_case, overrides) => {
    expect(coinsForResponse(response(overrides))).toBe(0);
  });
});
