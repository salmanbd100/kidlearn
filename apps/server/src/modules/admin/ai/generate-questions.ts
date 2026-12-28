import type { GradeLevel } from "@kidlearn/db";
import {
  QUIZ_DIFFICULTIES,
  QUIZ_POOL_BY_CLASS,
  QUIZ_QUESTION_TYPES,
  type QuizDifficulty,
  type QuizQuestionType,
  quizGenerationQuestionSchema,
} from "@kidlearn/types";
import { type CallScope, router } from "./providers/router.js";
import type { GenerationStopReason, TokenUsage } from "./types.js";
import { buildRetryFeedback, flatten } from "./validation-feedback.js";

export interface PlannedQuestion {
  format: QuizQuestionType;
  difficulty: QuizDifficulty;
}

// The format is chosen here, not by the model: it is the call's response schema, and the four-format union
// (12KB, 15 levels deep) is rejected by Gemini's responseJsonSchema with a 400 INVALID_ARGUMENT. Every provider gets
// one call per question for now; whether OpenAI takes a whole quiz in one call is decided from eval numbers (spec 47).
/** Tiers come in blocks and formats rotate across them, so no tier with two questions is a single format. */
export function planQuestionPool(
  grade: GradeLevel,
  count: number = QUIZ_POOL_BY_CLASS[grade],
): PlannedQuestion[] {
  const base = Math.floor(count / QUIZ_DIFFICULTIES.length);
  const spare = count % QUIZ_DIFFICULTIES.length;
  const sizes: Record<QuizDifficulty, number> = {
    easy: base + (spare > 1 ? 1 : 0),
    medium: base + (spare > 0 ? 1 : 0),
    hard: base,
  };

  return QUIZ_DIFFICULTIES.flatMap((difficulty) =>
    Array.from({ length: sizes[difficulty] }, () => difficulty),
  ).map((difficulty, index) => ({
    difficulty,
    format: QUIZ_QUESTION_TYPES[index % QUIZ_QUESTION_TYPES.length],
  }));
}

/** What a job's attempts share, so a retry asks again only for the questions that failed. Keyed by plan index. */
export interface QuestionProgress {
  valid: Map<number, unknown>;
  feedback: Map<number, string>;
}

export function newQuestionProgress(): QuestionProgress {
  return { valid: new Map(), feedback: new Map() };
}

export interface GenerateQuestionsOptions {
  system: string;
  plan: readonly PlannedQuestion[];
  /** `position` is 1-based: it is what the prompt calls the question. */
  buildPrompt: (slot: PlannedQuestion, position: number) => string;
  promptVersion: string;
  progress?: QuestionProgress;
  scope?: CallScope;
}

export interface GenerateQuestionsResult {
  questions: unknown[];
  /** The prompts this call sent, by 1-based position. */
  prompts: Record<string, string>;
  usage: TokenUsage;
  stopReason: GenerationStopReason | null;
  refusal?: string;
}

export async function generateQuestions(
  options: GenerateQuestionsOptions,
): Promise<GenerateQuestionsResult> {
  const progress = options.progress ?? newQuestionProgress();
  const questions: unknown[] = [];
  const prompts: Record<string, string> = {};
  const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };

  for (const [index, slot] of options.plan.entries()) {
    if (progress.valid.has(index)) {
      questions.push(progress.valid.get(index));
      continue;
    }

    const prompt = options.buildPrompt(slot, index + 1);
    prompts[`question ${index + 1}`] = prompt;
    const schema = quizGenerationQuestionSchema(slot.format, slot.difficulty);
    const feedback = progress.feedback.get(index);
    const generated = await router.text(
      "quiz",
      {
        system: options.system,
        user: prompt,
        schema,
        ...(feedback === undefined ? {} : { feedback }),
      },
      {
        promptVersion: options.promptVersion,
        ...(options.scope === undefined ? {} : { scope: options.scope }),
      },
    );

    usage.inputTokens += generated.usage.inputTokens;
    usage.outputTokens += generated.usage.outputTokens;

    // A refusal or cut-off ends the set: runGenerationJob fails the job on either without a retry,
    // so further calls would be paid for and thrown away.
    if (
      generated.stopReason === "refusal" ||
      generated.stopReason === "max_tokens"
    ) {
      return {
        questions,
        prompts,
        usage,
        stopReason: generated.stopReason,
        ...(generated.refusal === undefined
          ? {}
          : { refusal: generated.refusal }),
      };
    }

    questions.push(generated.raw);
    const checked = schema.safeParse(generated.raw);
    if (checked.success) progress.valid.set(index, generated.raw);
    else {
      progress.feedback.set(index, buildRetryFeedback(flatten(checked.error)));
    }
  }

  return { questions, prompts, usage, stopReason: "stop" };
}
