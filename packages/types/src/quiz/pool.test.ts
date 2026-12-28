import { describe, expect, it } from "vitest";
import { GRADE_LEVELS, type GradeLevelValue } from "../api/children.js";
import { QUIZ_LENGTH_BOUNDS } from "../domain/quiz-length.js";
import {
  lowestGrade,
  MIX_BAND_SHARES,
  mixBandFor,
  type PoolQuestion,
  planServedMix,
  QUIZ_POOL_BOUNDS,
  QUIZ_POOL_BY_CLASS,
  QUIZ_SERVED_BY_CLASS,
  QUIZ_TIER_MINIMUM_BY_CLASS,
  type QuizDifficulty,
  seedFrom,
} from "./pool.js";

function pool(tiers: Partial<Record<QuizDifficulty, number>>): PoolQuestion[] {
  let sortOrder = 0;
  return (["easy", "medium", "hard"] as const).flatMap((difficulty) =>
    Array.from({ length: tiers[difficulty] ?? 0 }, (_, index) => {
      sortOrder += 1;
      return { id: `${difficulty}-${index}`, difficulty, sortOrder };
    }),
  );
}

function tally(
  questionIds: readonly string[],
  questions: readonly PoolQuestion[],
): Record<QuizDifficulty, number> {
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const id of questionIds) {
    const question = questions.find((candidate) => candidate.id === id);
    counts[question?.difficulty ?? "medium"] += 1;
  }
  return counts;
}

/** Accuracy and response count that land in each band. */
const BAND_INPUT = {
  default: { accuracy: 0, responses: 5 },
  low: { accuracy: 0.3, responses: 20 },
  mid: { accuracy: 0.7, responses: 20 },
  high: { accuracy: 0.9, responses: 20 },
} as const;

describe("pool constants", () => {
  it.each(GRADE_LEVELS)(
    "%s serves within FR-LSN-04 from a larger pool",
    (grade) => {
      const served = QUIZ_SERVED_BY_CLASS[grade];
      const generated = QUIZ_POOL_BY_CLASS[grade];
      expect(served).toBeGreaterThanOrEqual(QUIZ_LENGTH_BOUNDS.min);
      expect(served).toBeLessThanOrEqual(QUIZ_LENGTH_BOUNDS.max);
      expect(generated).toBeGreaterThanOrEqual(served + 3);
      expect(generated).toBeLessThanOrEqual(QUIZ_POOL_BOUNDS.max);
      expect(3 * QUIZ_TIER_MINIMUM_BY_CLASS[grade]).toBeLessThanOrEqual(
        generated,
      );
    },
  );

  it("every band's shares sum to one", () => {
    for (const shares of Object.values(MIX_BAND_SHARES)) {
      expect(shares.easy + shares.medium + shares.hard).toBeCloseTo(1);
    }
  });
});

describe("mixBandFor", () => {
  it.each([
    [1, 5, "default"],
    [0.59, 6, "low"],
    [0.6, 6, "mid"],
    [0.85, 20, "mid"],
    [0.86, 20, "high"],
  ] as const)(
    "accuracy %s over %s responses → %s",
    (accuracy, responses, band) => {
      expect(mixBandFor(accuracy, responses)).toBe(band);
    },
  );
});

describe("planServedMix", () => {
  const roomy = pool({ easy: 4, medium: 4, hard: 4 });

  it.each([
    ["CLASS_1", "default", { easy: 1, medium: 3, hard: 1 }],
    ["CLASS_1", "low", { easy: 3, medium: 2, hard: 0 }],
    ["CLASS_1", "mid", { easy: 1, medium: 3, hard: 1 }],
    ["CLASS_1", "high", { easy: 0, medium: 2, hard: 3 }],
    ["CLASS_2", "default", { easy: 2, medium: 3, hard: 1 }],
    ["CLASS_2", "low", { easy: 3, medium: 2, hard: 1 }],
    ["CLASS_2", "high", { easy: 1, medium: 2, hard: 3 }],
    ["CLASS_4", "default", { easy: 2, medium: 4, hard: 1 }],
    ["CLASS_4", "high", { easy: 1, medium: 3, hard: 3 }],
    ["CLASS_5", "default", { easy: 2, medium: 4, hard: 2 }],
    ["CLASS_5", "low", { easy: 4, medium: 3, hard: 1 }],
    ["CLASS_5", "high", { easy: 1, medium: 3, hard: 4 }],
  ] as const)("%s in the %s band serves %j", (grade, band, expected) => {
    const mix = planServedMix({
      pool: roomy,
      ...BAND_INPUT[band],
      grade,
      seed: 7,
    });
    expect(mix.band).toBe(band);
    expect(mix.questionIds).toHaveLength(QUIZ_SERVED_BY_CLASS[grade]);
    expect(tally(mix.questionIds, roomy)).toEqual(expected);
  });

  it("a short tier borrows from medium first", () => {
    const short = pool({ easy: 4, medium: 2, hard: 2 });
    const mix = planServedMix({
      pool: short,
      ...BAND_INPUT.high,
      grade: "CLASS_1",
      seed: 1,
    });
    // high wants 0/2/3; hard holds 2 and medium has none spare, so easy lends the third.
    expect(tally(mix.questionIds, short)).toEqual({
      easy: 1,
      medium: 2,
      hard: 2,
    });
  });

  it("a short hard tier borrows from medium when medium has spare", () => {
    const short = pool({ easy: 3, medium: 3, hard: 2 });
    const mix = planServedMix({
      pool: short,
      ...BAND_INPUT.high,
      grade: "CLASS_1",
      seed: 1,
    });
    expect(tally(mix.questionIds, short)).toEqual({
      easy: 0,
      medium: 3,
      hard: 2,
    });
  });

  it.each([
    ["CLASS_1", "default", { medium: 4, hard: 4 }],
    ["CLASS_4", "default", { medium: 4, hard: 4 }],
    ["CLASS_1", "low", { medium: 6, hard: 6 }],
    ["CLASS_5", "low", { medium: 6, hard: 6 }],
    ["CLASS_1", "low", { easy: 2, medium: 3, hard: 3 }],
    ["CLASS_1", "low", { easy: 2, medium: 2, hard: 2 }],
  ] as const)(
    "%s in the %s band serves exactly the serve size from %j",
    (grade, band, tiers) => {
      const skewed = pool(tiers);
      const mix = planServedMix({
        pool: skewed,
        ...BAND_INPUT[band],
        grade,
        seed: 5,
      });
      expect(mix.questionIds).toHaveLength(QUIZ_SERVED_BY_CLASS[grade]);
      expect(new Set(mix.questionIds).size).toBe(mix.questionIds.length);
    },
  );

  it("serves exactly the serve size from every pool shape larger than it", () => {
    for (const grade of GRADE_LEVELS) {
      const served = QUIZ_SERVED_BY_CLASS[grade];
      for (const band of Object.keys(
        BAND_INPUT,
      ) as (keyof typeof BAND_INPUT)[]) {
        for (let easy = 0; easy <= QUIZ_POOL_BOUNDS.max; easy++) {
          for (
            let medium = 0;
            easy + medium <= QUIZ_POOL_BOUNDS.max;
            medium++
          ) {
            for (
              let hard = 0;
              easy + medium + hard <= QUIZ_POOL_BOUNDS.max;
              hard++
            ) {
              if (easy + medium + hard <= served) continue;
              const shape = pool({ easy, medium, hard });
              const mix = planServedMix({
                pool: shape,
                ...BAND_INPUT[band],
                grade,
                seed: 13,
              });
              expect(
                mix.questionIds,
                `${grade} ${band} ${easy}/${medium}/${hard}`,
              ).toHaveLength(served);
            }
          }
        }
      }
    }
  });

  it("an untagged pool reads as medium and still fills the serve size", () => {
    const untagged = Array.from({ length: 8 }, (_, index) => ({
      id: `q${index}`,
      sortOrder: index,
    }));
    const mix = planServedMix({
      pool: untagged,
      ...BAND_INPUT.low,
      grade: "CLASS_1",
      seed: 3,
    });
    expect(mix.questionIds).toHaveLength(5);
    expect(new Set(mix.questionIds).size).toBe(5);
  });

  it("serves the whole pool, in served order, when it is no bigger than the serve size", () => {
    const small = [
      { id: "h", difficulty: "hard" as const, sortOrder: 1 },
      { id: "e2", difficulty: "easy" as const, sortOrder: 4 },
      { id: "m", sortOrder: 2 },
      { id: "e1", difficulty: "easy" as const, sortOrder: 3 },
    ];
    const mix = planServedMix({
      pool: small,
      ...BAND_INPUT.high,
      grade: "CLASS_1",
      seed: 9,
    });
    expect(mix.questionIds).toEqual(["e1", "e2", "m", "h"]);
  });

  it("orders the served set easy → medium → hard, then by sortOrder", () => {
    const mix = planServedMix({
      pool: roomy,
      ...BAND_INPUT.mid,
      grade: "CLASS_5",
      seed: 11,
    });
    const tiers = mix.questionIds.map((id) => id.split("-")[0]);
    expect(tiers).toEqual([...tiers].sort((a, b) => order(a) - order(b)));
    for (const tier of ["easy", "medium", "hard"]) {
      const sortOrders = mix.questionIds
        .filter((id) => id.startsWith(tier))
        .map((id) => roomy.find((question) => question.id === id)?.sortOrder);
      expect(sortOrders).toEqual(
        [...sortOrders].sort((a, b) => (a ?? 0) - (b ?? 0)),
      );
    }
  });

  it("is deterministic for a seed and varies across seeds", () => {
    const input = { pool: roomy, ...BAND_INPUT.mid, grade: "CLASS_1" as const };
    const first = planServedMix({
      ...input,
      seed: seedFrom("child", "quiz", "t1"),
    });
    const again = planServedMix({
      ...input,
      seed: seedFrom("child", "quiz", "t1"),
    });
    expect(again).toEqual(first);

    const seen = new Set(
      Array.from({ length: 20 }, (_, index) =>
        planServedMix({
          ...input,
          seed: seedFrom("child", "quiz", `t${index}`),
        }).questionIds.join(","),
      ),
    );
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("lowestGrade", () => {
  it.each([
    [["CLASS_3", "CLASS_1"], "CLASS_1"],
    [["CLASS_5", "CLASS_4"], "CLASS_4"],
    [[], "CLASS_2"],
  ] as const)("%j → %s", (grades, expected) => {
    expect(lowestGrade(grades as readonly GradeLevelValue[], "CLASS_2")).toBe(
      expected,
    );
  });
});

function order(tier: string | undefined): number {
  return ["easy", "medium", "hard"].indexOf(tier ?? "");
}
