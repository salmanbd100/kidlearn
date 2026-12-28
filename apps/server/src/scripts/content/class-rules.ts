/**
 * The per-class rule book the `create-content` skill writes to. `content:load` enforces the card counts and words
 * per card; the rest is guidance a reviewer judges.
 *
 * Drafted from the NCTB primary curriculum's general scope, not checked against a particular textbook edition.
 */
import type { GradeLevel } from "@kidlearn/db";
import type { QuizDifficulty } from "@kidlearn/types";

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
