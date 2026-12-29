import type {
  GradeLevelValue,
  Locale,
  QuizDifficulty,
  SubjectIcon,
} from "@kidlearn/types";

export const GRADE_LABELS: Record<GradeLevelValue, string> = {
  CLASS_1: "Class 1",
  CLASS_2: "Class 2",
  CLASS_3: "Class 3",
  CLASS_4: "Class 4",
  CLASS_5: "Class 5",
};

export const DIFFICULTY_LABELS: Record<QuizDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  bn: "Bangla",
};

export const SUBJECT_ICON_LABELS: Record<SubjectIcon, string> = {
  bangla: "Bangla letter (অ)",
  english: "English letters (Abc)",
  numbers: "Numbers (123)",
  science: "Flask",
  globe: "Globe",
  idea: "Light bulb",
  book: "Open book",
};
