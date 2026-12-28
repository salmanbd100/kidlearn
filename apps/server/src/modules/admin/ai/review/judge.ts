import type { Prisma } from "@kidlearn/db";
import {
  buildReviewReportSchema,
  LOCALES,
  type ReviewReportEnvelope,
} from "@kidlearn/types";
import { env } from "../../../../config/env.js";
import { logger } from "../../../../config/logger.js";
import { ApiError } from "../../../../shared/errors/errors.js";
import { asRecord, readString } from "../../../../shared/utils/json-record.js";
import { withPlaceholderAssets } from "../placeholder-assets.js";
import {
  buildReviewUserPrompt,
  REVIEW_PROMPT_VERSION,
  REVIEW_SYSTEM_PROMPT,
  type ReviewBrief,
  type ReviewedJobType,
} from "../prompts/review.js";
import { type CallRecorder, ledger } from "../providers/call-buffer.js";
import { newCallScope, type Router, router } from "../providers/router.js";
import type { ProviderId } from "../providers/types.js";
import type { StructuredGeneration } from "../types.js";
import { buildRetryFeedback, flatten } from "../validation-feedback.js";
import { childFacingText } from "./child-facing-text.js";
import { readGradeLevels, readLanguages } from "./job.js";

const MAX_ATTEMPTS = 2;
const TIMED_OUT = "the review timed out";
const REASON_MAX = 500;

export interface ReviewDraftInput {
  type: ReviewedJobType;
  brief: ReviewBrief;
  /** The parsed output, before or after placeholder rewriting. */
  draft: unknown;
  /** Never asked to judge its own draft. Null when unknown: an MCP client's name is its own claim (spec 47 D4). */
  authorProvider: ProviderId | null;
  jobId?: string;
  timeoutMs?: number;
  /** Where the calls are recorded; an MCP submission buffers them until its job row exists. */
  calls?: CallRecorder;
}

type Moderation = ReviewReportEnvelope["moderation"];
type Verdict = Omit<ReviewReportEnvelope, "moderation">;
type Unanswered = { status: "skipped" | "failed"; reason: string };

interface ReviewContext {
  reviewer: Pick<Router, "text" | "moderation">;
  calls: CallRecorder;
  signal: AbortSignal;
}

/**
 * The AI review (FR-AI-12): moderation, and a judge from another provider. Never throws — a missing review is an
 * envelope that says so, because the human reviewer is the gate and a provider outage must not stop content (D3).
 */
export async function reviewDraft(
  input: ReviewDraftInput,
  reviewer: ReviewContext["reviewer"] = router,
): Promise<ReviewReportEnvelope> {
  const expiry = new AbortController();
  const context: ReviewContext = {
    reviewer,
    calls: input.calls ?? ledger,
    signal: expiry.signal,
  };
  // Each half lands here as it finishes, so running out of time loses only what had not been answered.
  let moderation: Moderation = {
    status: "skipped",
    flagged: false,
    categories: [],
    reason: TIMED_OUT,
  };
  let verdict: Verdict = { status: "skipped", reason: TIMED_OUT, judge: null };
  let timer: NodeJS.Timeout | undefined;

  const review = async (): Promise<void> => {
    const draft = withPlaceholderAssets(input.draft);
    // Side by side: a moderation call that hangs must not use up the judge's time.
    await Promise.all([
      moderate(draft, input, context, (soFar) => {
        moderation = soFar;
      }),
      judge(draft, input, context).then((answered) => {
        verdict = answered;
      }),
    ]);
  };
  const expired = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      // Stops the next call; one already sent is answered, recorded and ignored.
      expiry.abort();
      resolve();
    }, input.timeoutMs ?? env.AI_REVIEW_TIMEOUT_MS);
  });

  try {
    await Promise.race([review(), expired]);
  } catch (error) {
    logger.error({ err: error, jobId: input.jobId }, "ai review crashed");
    verdict = { status: "failed", reason: describe(error), judge: null };
  } finally {
    clearTimeout(timer);
  }
  return { ...verdict, moderation };
}

/** Reports after every answer, so a flag raised in one language survives the other failing or running out of time. */
async function moderate(
  draft: unknown,
  { jobId }: ReviewDraftInput,
  { reviewer, calls, signal }: ReviewContext,
  report: (soFar: Moderation) => void,
): Promise<void> {
  const text = childFacingText(draft);
  const categories = new Set<string>();
  let flagged = false;
  let unanswered: Unanswered | undefined;

  await Promise.all(
    LOCALES.filter((locale) => text[locale].length > 0).map(async (locale) => {
      try {
        const result = await reviewer.moderation(text[locale].join("\n"), {
          scope: newCallScope(jobId),
          record: calls.record,
          signal,
        });
        signal.throwIfAborted();
        flagged ||= result.flagged;
        for (const category of result.categories) categories.add(category);
        report({
          status: "skipped",
          reason: TIMED_OUT,
          flagged,
          categories: [...categories],
        });
      } catch (error) {
        signal.throwIfAborted();
        unanswered = explain(error, "no moderation provider is configured");
      }
    }),
  );
  report({
    ...(unanswered ?? { status: "complete" }),
    flagged,
    categories: [...categories],
  });
}

async function judge(
  draft: unknown,
  { type, brief, authorProvider, jobId }: ReviewDraftInput,
  { reviewer, calls, signal }: ReviewContext,
): Promise<Verdict> {
  const schema = buildReviewReportSchema(brief.languages);
  const user = buildReviewUserPrompt({ type, brief, draft });
  const scope = newCallScope(jobId);
  let feedback: string | undefined;
  let by: Verdict["judge"] = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    scope.attempt = attempt;
    scope.answers = [];

    let generated: StructuredGeneration;
    try {
      generated = await reviewer.text(
        "review",
        {
          system: REVIEW_SYSTEM_PROMPT,
          user,
          schema,
          ...(feedback === undefined ? {} : { feedback }),
        },
        {
          scope,
          exclude: authorProvider === null ? [] : [authorProvider],
          promptVersion: REVIEW_PROMPT_VERSION,
          record: calls.record,
          signal,
        },
      );
    } catch (error) {
      signal.throwIfAborted();
      return {
        ...explain(
          error,
          authorProvider === null
            ? "no AI text provider is configured"
            : "no AI provider other than the draft's own author is configured",
        ),
        judge: by,
      };
    }
    signal.throwIfAborted();

    const answer = scope.answers[0];
    if (answer !== undefined) {
      by = {
        provider: answer.provider,
        model: answer.model,
        promptVersion: REVIEW_PROMPT_VERSION,
      };
      // The feedback is about this provider's answer (spec 45 D4).
      scope.pins.review = answer.provider;
    }

    if (generated.stopReason === "refusal") {
      return {
        status: "failed",
        reason: "the judge declined to review this draft",
        judge: by,
      };
    }

    const parsed = schema.safeParse(generated.raw);
    if (parsed.success) {
      return { status: "complete", judge: by, report: parsed.data };
    }
    if (answer?.callId !== undefined) {
      await calls.markSchemaInvalid([answer.callId]);
    }
    if (generated.stopReason === "max_tokens") {
      return {
        status: "failed",
        reason: "the judge's report was cut off before it was complete",
        judge: by,
      };
    }
    feedback = buildRetryFeedback(flatten(parsed.error));
  }

  return {
    status: "failed",
    reason: "the judge's report did not fit the expected shape, twice",
    judge: by,
  };
}

function explain(error: unknown, notConfigured: string): Unanswered {
  if (error instanceof ApiError) {
    if (error.code === "AI_PROVIDER_NOT_CONFIGURED") {
      return { status: "skipped", reason: notConfigured };
    }
    if (error.code === "RATE_LIMITED") {
      return {
        status: "skipped",
        reason: "every provider that could do it has spent today's cap",
      };
    }
  }
  return { status: "failed", reason: describe(error) };
}

function describe(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(
    0,
    REASON_MAX,
  );
}

/** The brief, read from what the job recorded as its input, so both doors describe a draft the same way. */
export function readReviewBrief(input: Prisma.JsonObject): ReviewBrief {
  const record = asRecord(input);
  const fields = {
    subjectName: readString(record, "subjectName"),
    topicName: readString(record, "topicName"),
    focus:
      readString(record, "lessonFocus") ??
      readString(record, "theme") ??
      readString(record, "lessonTitle"),
    taught: readString(record, "lessonContext"),
  };
  return {
    gradeLevels: readGradeLevels(record),
    languages: readLanguages(record),
    ...Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined),
    ),
  };
}

export function isReviewedJobType(type: string): type is ReviewedJobType {
  return type === "lesson" || type === "story" || type === "quiz";
}
