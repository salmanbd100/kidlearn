import { describe, expect, it } from "vitest";
import { defaultReadAloud, isNarrationExpected } from "./children.js";

describe("defaultReadAloud", () => {
  it.each(["CLASS_1", "CLASS_2"] as const)("is on for %s", (grade) => {
    expect(defaultReadAloud(grade)).toBe(true);
  });

  it.each(["CLASS_3", "CLASS_4", "CLASS_5"] as const)(
    "is off for %s, whose children read for themselves",
    (grade) => {
      expect(defaultReadAloud(grade)).toBe(false);
    },
  );
});

describe("isNarrationExpected (FR-QUIZ-05)", () => {
  it("expects narration when any class is still learning to read", () => {
    expect(isNarrationExpected(["CLASS_2", "CLASS_3"])).toBe(true);
  });

  it("leaves it optional for Class 3–5 only", () => {
    expect(isNarrationExpected(["CLASS_3", "CLASS_4", "CLASS_5"])).toBe(false);
  });

  it("expects nothing of content not yet assigned a class", () => {
    expect(isNarrationExpected([])).toBe(false);
  });
});
