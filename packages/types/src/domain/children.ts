import type { GradeLevelValue } from "../api/children.js";

/** FR-PROF-01: the server refuses a sixth profile; the dashboard hides "Add" at the same count. */
export const MAX_CHILDREN_PER_PARENT = 5;

/** The classes still learning to read: narration starts by itself, and their content is expected to carry it. */
const LEARNING_TO_READ: readonly GradeLevelValue[] = ["CLASS_1", "CLASS_2"];

/**
 * FR-PROF-08: read-aloud starts on for Class 1–2, whose children are still learning to read, and
 * off for Class 3–5. Only the initial value — the parent may change it, and a class change never does.
 */
export function defaultReadAloud(grade: GradeLevelValue): boolean {
  return LEARNING_TO_READ.includes(grade);
}

/**
 * FR-QUIZ-05: "Question audio is expected for Class 1–2 content and optional for Class 3–5." True when
 * any class the content is for is still learning to read.
 */
export function isNarrationExpected(
  grades: readonly GradeLevelValue[],
): boolean {
  return grades.some((grade) => LEARNING_TO_READ.includes(grade));
}
