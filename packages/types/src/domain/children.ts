import type { GradeLevelValue } from "../api/children.js";

/** FR-PROF-01: the server refuses a sixth profile; the dashboard hides "Add" at the same count. */
export const MAX_CHILDREN_PER_PARENT = 5;

const READ_ALOUD_BY_DEFAULT: readonly GradeLevelValue[] = [
  "CLASS_1",
  "CLASS_2",
];

/**
 * FR-PROF-08: read-aloud starts on for Class 1–2, whose children are still learning to read, and
 * off for Class 3–5. Only the initial value — the parent may change it, and a class change never does.
 */
export function defaultReadAloud(grade: GradeLevelValue): boolean {
  return READ_ALOUD_BY_DEFAULT.includes(grade);
}
