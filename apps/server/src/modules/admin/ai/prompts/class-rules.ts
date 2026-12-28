/**
 * The one per-class rule book (spec 46 D3): the system prompt, the user prompts and the MCP guide all read it, so a
 * rule changed here changes for both doors. A change here changes prompt text, so bump the versions that
 * `versions.test.ts` names.
 *
 * Drafted from the NCTB primary curriculum's general scope, not checked against a particular textbook edition —
 * a Class 1–3 teacher still has to review the table (spec 46, open question 1).
 */
import type { GradeLevel } from "@kidlearn/db";
import { GRADE_LEVELS, type QuizDifficulty } from "@kidlearn/types";
import { GRADE_LABELS } from "./labels.js";

export interface ClassRules {
  readingLevel: string;
  maxSentenceWords: number;
  numberRange: string;
  /** Explainer cards per lesson, as [fewest, most]. */
  cardCount: readonly [number, number];
  cardMaxWords: number;
  examples: string;
  /** What each quiz tier asks of a child of this class. */
  difficulty: Record<QuizDifficulty, string>;
}

export const CLASS_RULES: Record<GradeLevel, ClassRules> = {
  CLASS_1: {
    readingLevel: "a beginning reader: common, short, concrete words",
    maxSentenceWords: 8,
    numberRange: "whole numbers up to 20",
    cardCount: [3, 4],
    cardMaxWords: 20,
    examples: "things a child touches at home: mangoes, marbles, fingers",
    difficulty: {
      easy: "recognise or name one thing exactly as the lesson showed it",
      medium: "use the idea once on a new, familiar thing",
      hard: "compare two things or take one small extra step",
    },
  },
  CLASS_2: {
    readingLevel: "an early reader: short sentences, everyday words",
    maxSentenceWords: 10,
    numberRange: "whole numbers up to 100",
    cardCount: [3, 4],
    cardMaxWords: 30,
    examples: "school, market and family life",
    difficulty: {
      easy: "recall one fact or do one step the lesson showed",
      medium: "apply the method to new values or a new example",
      hard: "a two-step question, or choose which idea applies",
    },
  },
  CLASS_3: {
    readingLevel:
      "a developing reader: simple sentences, new terms explained as they appear",
    maxSentenceWords: 12,
    numberRange: "whole numbers up to 1,000",
    cardCount: [3, 5],
    cardMaxWords: 40,
    examples: "the neighbourhood, crops, rivers, seasons",
    difficulty: {
      easy: "recall a fact or term from the lesson",
      medium: "apply the idea to a new example",
      hard: "combine two ideas from the lesson, or explain why",
    },
  },
  CLASS_4: {
    readingLevel:
      "a fluent reader of short paragraphs who is learning subject terms",
    maxSentenceWords: 15,
    numberRange: "whole numbers up to 100,000, simple fractions",
    cardCount: [4, 5],
    cardMaxWords: 50,
    examples: "districts of Bangladesh, weather, health, simple money sums",
    difficulty: {
      easy: "recall or recognise a term, fact or single operation",
      medium: "apply a method to an unfamiliar example",
      hard: "two or three steps, or reason from cause to effect",
    },
  },
  CLASS_5: {
    readingLevel: "a confident reader of the class textbook",
    maxSentenceWords: 18,
    numberRange:
      "whole numbers up to one crore, fractions, decimals and percentages",
    cardCount: [4, 6],
    cardMaxWords: 60,
    examples: "national geography, history, environment, budgets",
    difficulty: {
      easy: "recall a definition, fact or single operation",
      medium: "apply a method to a new situation",
      hard: "multi-step problem solving, or compare and justify",
    },
  },
};

export function describeClassRules(grade: GradeLevel): string {
  const rules = CLASS_RULES[grade];
  return `${GRADE_LABELS[grade]} — ${rules.readingLevel}. Sentences of at most ${rules.maxSentenceWords} words; ${rules.numberRange}; examples from ${rules.examples}.`;
}

export function describeAllClassRules(): string {
  return GRADE_LEVELS.map((grade) => `- ${describeClassRules(grade)}`).join(
    "\n",
  );
}
