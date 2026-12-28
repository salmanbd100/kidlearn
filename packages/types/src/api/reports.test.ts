import { describe, expect, it } from "vitest";
import { readWeeklyMetrics, WeeklyReportMetricsSchema } from "./reports.js";

const COMMON = {
  activeDays: 3,
  learningMinutes: 42,
  lessonsCompleted: 2,
  storiesCompleted: 1,
  quizAccuracy: 80,
  quizFirstAttempts: 10,
  quizFirstAttemptsCorrect: 8,
  badgesEarned: [],
  noteKey: "steadyProgress",
  noteParams: { count: 2 },
};

describe("readWeeklyMetrics", () => {
  it("reads a current-shape week unchanged", () => {
    const stored = { ...COMMON, keyTerms: [{ en: "sum", bn: "যোগফল" }] };

    const result = readWeeklyMetrics(stored);

    expect(result.success && result.data).toEqual(stored);
  });

  it("maps a pre-spec-49 week's letters, words and numbers into key terms", () => {
    const result = readWeeklyMetrics({
      ...COMMON,
      newLetters: ["ক"],
      newWords: ["apple"],
      newNumbers: ["7"],
    });

    expect(result.success).toBe(true);
    expect(result.success && result.data.keyTerms).toEqual([
      { en: "ক", bn: "ক" },
      { en: "apple", bn: "apple" },
      { en: "7", bn: "7" },
    ]);
    expect(result.success && "newLetters" in result.data).toBe(false);
  });

  it("still rejects a stored blob that is neither shape", () => {
    expect(readWeeklyMetrics({ ...COMMON }).success).toBe(false);
    expect(readWeeklyMetrics(null).success).toBe(false);
  });

  it("keeps the write schema strict about the old fields", () => {
    expect(
      WeeklyReportMetricsSchema.safeParse({
        ...COMMON,
        keyTerms: [],
        newLetters: [],
      }).success,
    ).toBe(false);
  });
});
