import {
  QUIZ_QUESTION_SCHEMAS,
  QUIZ_QUESTION_TYPES,
  type QuizQuestionType,
} from "@kidlearn/types";
import { type CallScope, router } from "./providers/router.js";
import type { GenerationStopReason, TokenUsage } from "./types.js";

// The format is chosen here, not by the model: it is the call's response schema, and the four-format union
// (12KB, 15 levels deep) is rejected by Gemini's responseJsonSchema with a 400 INVALID_ARGUMENT. Every provider gets
// one call per question for now; whether OpenAI takes a whole quiz in one call is file 46's, from eval numbers.
export function planQuestionFormats(count: number): QuizQuestionType[] {
  return Array.from(
    { length: count },
    (_, index) => QUIZ_QUESTION_TYPES[index % QUIZ_QUESTION_TYPES.length],
  );
}

export interface GenerateQuestionsOptions {
  system: string;
  formats: readonly QuizQuestionType[];
  /** `position` is 1-based: it is what the prompt calls the question. */
  buildPrompt: (format: QuizQuestionType, position: number) => string;
  retryFeedback?: string;
  scope?: CallScope;
}

export interface GenerateQuestionsResult {
  questions: unknown[];
  usage: TokenUsage;
  stopReason: GenerationStopReason | null;
  refusal?: string;
}

export async function generateQuestions(
  options: GenerateQuestionsOptions,
): Promise<GenerateQuestionsResult> {
  const questions: unknown[] = [];
  const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };

  for (const [index, format] of options.formats.entries()) {
    const prompt = options.buildPrompt(format, index + 1);
    const generated = await router.text(
      "quiz",
      {
        system: options.system,
        user: prompt,
        schema: QUIZ_QUESTION_SCHEMAS[format],
        ...(options.retryFeedback === undefined
          ? {}
          : { feedback: options.retryFeedback }),
      },
      options.scope === undefined ? {} : { scope: options.scope },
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
        usage,
        stopReason: generated.stopReason,
        ...(generated.refusal === undefined
          ? {}
          : { refusal: generated.refusal }),
      };
    }

    questions.push(generated.raw);
  }

  return { questions, usage, stopReason: "stop" };
}
