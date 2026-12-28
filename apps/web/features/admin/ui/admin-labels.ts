import type {
  AiProvider,
  GradeLevelValue,
  Locale,
  QuizDifficulty,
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

/** The vendor's product name, which is what a reviewer recognises; the model id follows it. */
export const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  anthropic: "Claude",
  gemini: "Gemini",
  google_tts: "Google Cloud TTS",
  openai: "OpenAI",
};
