import { describe, expect, it } from "vitest";
import { defaultReadAloud } from "./children.js";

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
