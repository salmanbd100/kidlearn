import type { GradeLevel } from "@kidlearn/db";
import {
  type Locale,
  lowestGrade,
  QUIZ_QUESTION_SCHEMAS,
  type QuizDifficulty,
  type QuizQuestionType,
  quizGenerationQuestionSchema,
} from "@kidlearn/types";
import { zodToJsonSchema } from "zod-to-json-schema";
import { PLACEHOLDER_ASSET_HOST } from "../placeholder-assets.js";
import { CLASS_RULES, describeClassRules } from "./class-rules.js";
import { GRADE_LABELS, LOCALE_LABELS } from "./labels.js";
import type { LessonPromptInput } from "./lesson.js";

export const QUIZ_PROMPT_VERSION = "quiz.v1";

export const HINT_MAX_WORDS = 20;

/** Shared with the MCP guide in file 46's second phase. */
export const HINT_RULES = `Write 1 or 2 hints, shown only after a wrong answer. Each hint nudges towards the method, is at most ${HINT_MAX_WORDS} words, is given in both English and Bangla, never contains the answer's text and never names the correct option or its id.`;

function toPromptJson(schema: Parameters<typeof zodToJsonSchema>[0]): string {
  return JSON.stringify(
    zodToJsonSchema(schema, { target: "jsonSchema7", $refStrategy: "none" }),
    null,
    2,
  );
}

// One schema per format, not the union: the union exceeds responseJsonSchema's limit (see generate-questions.ts).
// `Object.fromEntries` returns `Record<string, …>` whatever goes in; mapping the
// entries of a `Record<QuizQuestionType, …>` keeps exactly its keys.
export const QUIZ_QUESTION_JSON_SCHEMAS = Object.fromEntries(
  Object.entries(QUIZ_QUESTION_SCHEMAS).map(([type, schema]) => [
    type,
    toPromptJson(schema),
  ]),
) as Record<QuizQuestionType, string>;

export interface QuestionSlot {
  format: QuizQuestionType;
  difficulty: QuizDifficulty;
  /** 1-based, and named to the model so each question differs from the last. */
  position: number;
  total: number;
}

export type LessonQuestionPromptInput = LessonPromptInput &
  QuestionSlot & {
    /** The explainer cards' text: a question tests what the cards taught. */
    cardText: string;
  };

export function buildLessonQuestionUserPrompt(
  input: LessonQuestionPromptInput,
): string {
  return `Write question ${input.position} of ${input.total} for this lesson's quiz.

Class: ${GRADE_LABELS[input.gradeLevel]}
Class fit: ${describeClassRules(input.gradeLevel)}
Subject: ${input.subjectName}
Topic: ${input.topicName}
Lesson focus: ${input.lessonFocus}
What the lesson's cards teach:
${input.cardText}
Languages: ${input.languages.map((one) => LOCALE_LABELS[one]).join(", ")}
${questionRules(input, input.gradeLevel)}`;
}

export type QuizPromptInput = QuestionSlot & {
  lessonTitle: string;
  gradeLevels: readonly GradeLevel[];
  lessonContext: string;
  languages: readonly Locale[];
};

export function buildQuizUserPrompt(input: QuizPromptInput): string {
  const grade = lowestGrade(input.gradeLevels, "CLASS_1");
  return `Write question ${input.position} of ${input.total} for an existing lesson's quiz.

Lesson title: ${input.lessonTitle}
Classes: ${input.gradeLevels.map((one) => GRADE_LABELS[one]).join(", ")}
Class fit: ${describeClassRules(grade)}
What the lesson taught:
${input.lessonContext}
Languages: ${input.languages.map((one) => LOCALE_LABELS[one]).join(", ")}
${questionRules(input, grade)}`;
}

function questionRules(slot: QuestionSlot, grade: GradeLevel): string {
  return `Format: ${slot.format}
Difficulty: ${slot.difficulty} — ${CLASS_RULES[grade].difficulty[slot.difficulty]}

Rules:
- Answerable purely from what the lesson taught, and set \`difficulty\` to "${slot.difficulty}".
- The prompt is spoken aloud: phrase it as a friendly question, in every language.
- Ask something the quiz's other questions would not. This is question
  ${slot.position} of ${slot.total}, and they are written one at a time.
- ${HINT_RULES}
- Every image and audio URL is a placeholder — the artwork and the narration are produced
  separately, and yours are replaced before anything reaches a child. Use
  ${PLACEHOLDER_ASSET_HOST}/<kind>/<locale>/<short-slug>.<ext> and nothing else, never a real
  or invented CDN address. Write the \`alt\` text properly: it is what the illustrator and the
  screen reader both work from.
- The question must conform exactly to this JSON Schema (also enforced by the tool):

${toPromptJson(quizGenerationQuestionSchema(slot.format, slot.difficulty) as Parameters<typeof zodToJsonSchema>[0])}`;
}
