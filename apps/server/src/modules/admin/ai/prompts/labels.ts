import type { GradeLevel } from "@kidlearn/db";
import type { Locale } from "@kidlearn/types";

export const GRADE_LABELS: Record<GradeLevel, string> = {
  CLASS_1: "Class 1 (age 6)",
  CLASS_2: "Class 2 (age 7)",
  CLASS_3: "Class 3 (age 8)",
  CLASS_4: "Class 4 (age 9)",
  CLASS_5: "Class 5 (age 10)",
};

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  bn: "Bangla",
};
