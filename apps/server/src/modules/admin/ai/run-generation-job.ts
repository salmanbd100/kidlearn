import { type AIJobType, Prisma } from "@kidlearn/db";
import type { z } from "zod";
import { prisma } from "../../../config/prisma.js";
import { withSerializationRetry } from "../../../shared/utils/serializable-retry.js";
import { markCallsSchemaInvalid } from "./providers/record-call.js";
import {
  type Answer,
  type CallScope,
  newCallScope,
} from "./providers/router.js";
import { assertWithinDailyCap } from "./rate-guard.js";
import {
  isReviewedJobType,
  readReviewBrief,
  reviewDraft,
} from "./review/judge.js";
import {
  failStaleJobs,
  GENERATION_MAX_ATTEMPTS,
  IN_APP_REVIEW_TIMEOUT_MS,
} from "./stale-jobs.js";
import type { GenerationStopReason, TokenUsage } from "./types.js";
import { buildRetryFeedback, flatten } from "./validation-feedback.js";

export interface GenerationJobResult {
  jobId: string;
  status: "awaiting_review" | "failed";
}

export interface RunGenerationJobOptions<TParsed> {
  type: AIJobType;
  input: Prisma.JsonObject;
  requestedById?: string;
  /** Every prompt the job used, e.g. `system.v1+quiz.v1` (FR-AI-13); absent for media jobs, which have none. */
  promptVersion?: string;
  /** Pass `scope` to every router call: it carries the job id, the attempt and the retry's provider pin. */
  generate: (
    retryFeedback: string | undefined,
    scope: CallScope,
  ) => Promise<{
    raw: unknown;
    usage: TokenUsage;
    stopReason?: GenerationStopReason | null;
    refusal?: string;
    /** Prompts built from earlier answers, which `input` cannot hold because it is written before the first call. */
    prompts?: Record<string, string>;
  }>;
  /** Input is `unknown`: it is JSON the model wrote, and some schemas build their keys per request. */
  schema: z.ZodType<TParsed, z.ZodTypeDef, unknown>;
  persist: (
    parsed: TParsed,
    jobId: string,
    tx: Prisma.TransactionClient,
  ) => Promise<Prisma.JsonObject>;
}

type Attempt = {
  attempt: number;
  raw: Prisma.InputJsonValue;
  usage: TokenUsage;
  issues?: string;
  prompts?: Record<string, string>;
  stopReason?: GenerationStopReason | null;
  calls: Answer[];
};

const MAX_ATTEMPTS = GENERATION_MAX_ATTEMPTS;

export async function runGenerationJob<TParsed>(
  options: RunGenerationJobOptions<TParsed>,
): Promise<GenerationJobResult> {
  await failStaleJobs();

  // Re-checked in the same Serializable transaction that creates the row: the request-level check
  // reads the count before any row exists, so parallel requests all pass it.
  const job = await withSerializationRetry(() =>
    prisma.$transaction(
      async (tx) => {
        await assertWithinDailyCap(options.type, 1, tx);
        return tx.aIGenerationJob.create({
          data: {
            type: options.type,
            input: options.input,
            status: "pending",
            ...(options.promptVersion === undefined
              ? {}
              : { promptVersion: options.promptVersion }),
            ...(options.requestedById === undefined
              ? {}
              : { requestedById: options.requestedById }),
          },
          select: { id: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );

  await prisma.aIGenerationJob.update({
    where: { id: job.id },
    data: { status: "generating" },
  });

  const attempts: Attempt[] = [];
  const scope = newCallScope(job.id);

  const fail = async (error: string): Promise<GenerationJobResult> => {
    await prisma.aIGenerationJob.update({
      where: { id: job.id },
      data: { status: "failed", rawOutput: auditRecord(attempts, { error }) },
    });
    return { jobId: job.id, status: "failed" };
  };

  let parsed: TParsed | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const feedback =
      attempt === 1 ? undefined : buildRetryFeedback(attempts[0].issues ?? "");

    scope.attempt = attempt;
    if (attempt > 1) pinToPreviousAnswers(scope);
    scope.answers = [];

    let generated: Awaited<ReturnType<typeof options.generate>>;
    try {
      generated = await options.generate(feedback, scope);
    } catch (error) {
      return fail(describe(error));
    }

    const result = options.schema.safeParse(generated.raw);
    if (!result.success) {
      await markCallsSchemaInvalid(
        scope.answers.flatMap((answer) =>
          answer.callId === undefined ? [] : [answer.callId],
        ),
      );
    }
    attempts.push({
      attempt,
      raw: toJson(generated.raw),
      usage: generated.usage,
      calls: [...scope.answers],
      ...(generated.prompts === undefined
        ? {}
        : { prompts: generated.prompts }),
      ...(generated.stopReason === undefined
        ? {}
        : { stopReason: generated.stopReason }),
      ...(result.success ? {} : { issues: flatten(result.error) }),
    });

    if (result.success) {
      parsed = result.data;
      break;
    }

    const unretryable = describeUnretryableStop(generated);
    if (unretryable !== undefined) return fail(unretryable);
  }

  if (parsed === undefined) {
    return fail(
      `The model failed schema validation on both attempts:\n${attempts[attempts.length - 1]?.issues ?? ""}`,
    );
  }

  // A `const` so the narrowing survives into the closure below.
  const validated = parsed;
  const author = acceptedAuthor(attempts);

  // `validated` is JSON by construction (JSON.parse then a Zod parse) but not `Prisma.InputJsonValue` to the compiler.
  const parsedJson = toJson(validated);

  const review = isReviewedJobType(options.type)
    ? await reviewDraft({
        type: options.type,
        brief: readReviewBrief(options.input),
        draft: validated,
        authorProvider: author.provider ?? null,
        jobId: job.id,
        timeoutMs: IN_APP_REVIEW_TIMEOUT_MS,
      })
    : undefined;

  try {
    // One transaction, so the queue never holds a draft without its report or a report without its draft (spec 47 D1).
    await prisma.$transaction(async (tx) => {
      const entities = await options.persist(validated, job.id, tx);
      await tx.aIGenerationJob.update({
        where: { id: job.id },
        data: {
          status: "awaiting_review",
          ...author,
          ...(review === undefined ? {} : { reviewReport: toJson(review) }),
          rawOutput: auditRecord(attempts, { parsed: parsedJson, entities }),
        },
      });
    });
  } catch (error) {
    await prisma.aIGenerationJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        ...author,
        rawOutput: auditRecord(attempts, {
          parsed: parsedJson,
          error: describe(error),
        }),
      },
    });
    return { jobId: job.id, status: "failed" };
  }

  return { jobId: job.id, status: "awaiting_review" };
}

/** The retry's feedback is about one provider's answer, so each task goes back to whoever answered it (spec 45 D4). */
function pinToPreviousAnswers(scope: CallScope): void {
  for (const answer of scope.answers) {
    scope.pins[answer.task] ??= answer.provider;
  }
}

/**
 * The job's `provider`/`model`: whoever last answered the job's leading task — the lesson body ahead of its questions.
 * Not simply the last attempt's first call: a retry may ask again for one question and keep the body.
 */
function acceptedAuthor(attempts: Attempt[]): {
  provider?: Answer["provider"];
  model?: string;
} {
  const leadingTask = attempts[0]?.calls[0]?.task;
  const first = [...attempts]
    .reverse()
    .flatMap((attempt) => attempt.calls)
    .find((call) => call.task === leadingTask);
  return first === undefined
    ? {}
    : { provider: first.provider, model: first.model };
}

function describeUnretryableStop(generated: {
  stopReason?: GenerationStopReason | null;
  refusal?: string;
}): string | undefined {
  switch (generated.stopReason) {
    case "refusal":
      return `The model declined to answer (stopReason: refusal${
        generated.refusal === undefined ? "" : ` — ${generated.refusal}`
      }). Not retried: the same prompt would be declined again.`;
    case "max_tokens":
      return "The model's answer was cut off before the JSON was complete (stopReason: max_tokens), so there was nothing whole to validate. Not retried: an identical request would be cut off identically. Raise the generation token ceiling or ask for less in one call.";
    default:
      return undefined;
  }
}

function auditRecord(
  attempts: Attempt[],
  outcome: Prisma.InputJsonObject,
): Prisma.InputJsonObject {
  return {
    attempts: attempts.map((one) => ({
      attempt: one.attempt,
      raw: one.raw,
      usage: {
        inputTokens: one.usage.inputTokens,
        outputTokens: one.usage.outputTokens,
      },
      ...(one.stopReason === undefined || one.stopReason === null
        ? {}
        : { stopReason: one.stopReason }),
      ...(one.issues === undefined ? {} : { issues: one.issues }),
      ...(one.prompts === undefined ? {} : { prompts: one.prompts }),
      // Which provider answered each call, and whether it stood in for one that failed (FR-AI-14).
      calls: one.calls.map((call) => ({
        task: call.task,
        provider: call.provider,
        model: call.model,
        ...(call.fallbackFrom === undefined
          ? {}
          : { fallbackFrom: call.fallbackFrom }),
      })),
    })),
    usage: totalUsage(attempts),
    fallback: attempts.some((one) =>
      one.calls.some((call) => call.fallbackFrom !== undefined),
    ),
    ...outcome,
  };
}

// A failed attempt is billed too, so the total counts both.
function totalUsage(attempts: Attempt[]): Prisma.InputJsonObject {
  return {
    inputTokens: attempts.reduce((sum, one) => sum + one.usage.inputTokens, 0),
    outputTokens: attempts.reduce(
      (sum, one) => sum + one.usage.outputTokens,
      0,
    ),
    attempts: attempts.length,
  };
}

export function toJson(value: unknown): Prisma.InputJsonValue {
  // JSONB column boundary: JSON by construction, `unknown` to the compiler.
  return (value ?? null) as Prisma.InputJsonValue;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
