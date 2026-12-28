import {
  EXPLAINER_BODY_MAX_WORDS,
  EXPLAINER_CARD_BOUNDS,
  GRADE_LEVELS,
} from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { CLASS_RULES } from "./class-rules.js";

describe.each(GRADE_LEVELS)("the rules for %s", (grade) => {
  const rules = CLASS_RULES[grade];

  it("stay inside what an explainer card and deck can hold", () => {
    const [fewest, most] = rules.cardCount;

    expect(fewest).toBeGreaterThanOrEqual(EXPLAINER_CARD_BOUNDS.min);
    expect(most).toBeLessThanOrEqual(EXPLAINER_CARD_BOUNDS.max);
    expect(fewest).toBeLessThanOrEqual(most);
    expect(rules.cardMaxWords).toBeLessThanOrEqual(EXPLAINER_BODY_MAX_WORDS);
  });
});
