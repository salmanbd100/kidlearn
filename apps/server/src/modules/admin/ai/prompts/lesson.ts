import type { GradeLevel } from "@kidlearn/db";
import type { Locale } from "@kidlearn/types";
import { describeAllClassRules, describeClassRules } from "./class-rules.js";
import { GRADE_LABELS, LOCALE_LABELS } from "./labels.js";

/** Bump a version on any wording change to its prompt (FR-AI-13); `versions.test.ts` fails otherwise. */
export const SYSTEM_PROMPT_VERSION = "system.v1";
export const LESSON_PROMPT_VERSION = "lesson.v1";

// Named so the MCP guide can swap it for its own wording: over MCP there is no "provided tool".
export const OUTPUT_RULE =
  "Output ONLY by calling the provided tool with JSON conforming exactly to its schema.";

export const KIDLEARN_SYSTEM_PROMPT = `You are a curriculum writer for KidLearn, an educational platform for children
in Class 1 to Class 5 (ages 6 to 10) in Bangladesh, following the NCTB primary curriculum. A child
reads your text first and can have it read aloud on demand, so it must work on the page and aloud.

Class fit — sentence length, vocabulary and number range follow the target class:
${describeAllClassRules()}

Hard rules:
- NCTB alignment: teach what the chapter teaches, with the textbook's own terms and method.
- Accuracy: every fact, sum and answer key is correct. When unsure, leave it out.
- Safe: absolutely no violence, fear, scary imagery, danger, injury, or negative pressure; no
  religious instruction, no political content, no brand names. Mistakes are always okay and met
  with encouragement.
- Local, not foreign: everyday Bangladeshi names, places, food and festivals are welcome; no idiom
  or custom that only makes sense elsewhere.
- Bilingual: every child-facing string in EVERY requested language, natural and native — never a
  word-for-word translation. Bangla is plain, everyday চলিত ভাষা. A Bangla subject lesson teaches in
  Bangla; an English subject lesson teaches English.
- ${OUTPUT_RULE}`;

export interface LessonPromptInput {
  gradeLevel: GradeLevel;
  subjectName: string;
  topicName: string;
  lessonFocus: string;
  languages: readonly Locale[];
}

/** The brief alone; over MCP the whole lesson is written in one submission. */
export function buildLessonBrief(input: LessonPromptInput): string {
  const languages = input.languages
    .map((language) => LOCALE_LABELS[language])
    .join(", ");

  return `Generate a lesson plan.

Class: ${GRADE_LABELS[input.gradeLevel]}
Class fit: ${describeClassRules(input.gradeLevel)}
Subject: ${input.subjectName}
Topic: ${input.topicName}
Lesson focus: ${input.lessonFocus}
Languages: ${languages}

Produce:
1. title — the lesson name a child sees on its card, 2 to 5 words, per language. Write each
   one for the language it is in; do not translate the English one word for word.
2. learningObjectives — 2 to 4 short objectives (English only; internal, not child-facing).
3. introScript — 2 to 3 spoken sentences where a friendly mascot greets the child and says
   what they will learn today, per language. (FR-LSN-01)`;
}

export function buildLessonUserPrompt(input: LessonPromptInput): string {
  return `${buildLessonBrief(input)}

The explainer cards and the quiz are asked for separately.`;
}
