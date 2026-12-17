import type { AIProviderCallOutcome } from "@kidlearn/db";
import { logger } from "../../../../config/logger.js";
import { prisma } from "../../../../config/prisma.js";
import { estimateCostUsd } from "./pricing.js";
import type { AiTask, ProviderId } from "./types.js";

export type CallOutcome = AIProviderCallOutcome;

export interface ProviderCallRecord {
  jobId?: string;
  task: AiTask;
  provider: ProviderId;
  model: string;
  promptVersion?: string;
  attempt: number;
  fallbackFrom?: ProviderId;
  /** Tokens for text; characters for TTS; images for image calls (ai-integration-guide §5.11). */
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  outcome: CallOutcome;
}

type LedgerClient = Pick<typeof prisma, "aIProviderCall">;

/**
 * One `AIProviderCall` row and one log line per provider request (FR-AI-14). Outside any transaction, so a failed job
 * keeps the calls it was billed for (spec 45 D6). Carries no prompt or output text (NFR-SAFE-08).
 *
 * A ledger write that fails is logged, not thrown: the provider has already answered and been paid, and failing the
 * job over its bookkeeping would throw the answer away. Returns the row id, or undefined when the write failed.
 */
export async function recordProviderCall(
  record: ProviderCallRecord,
  client: LedgerClient = prisma,
): Promise<string | undefined> {
  const cost = estimateCostUsd(record.provider, record.model, record);
  const fields = { ...record, estimatedCostUsd: cost ?? null };

  logger.info({ aiProviderCall: fields }, "ai provider call");
  if (cost === undefined) {
    logger.warn(
      { provider: record.provider, model: record.model },
      "no price for this model in providers/pricing.ts; cost recorded as null",
    );
  }

  try {
    const row = await client.aIProviderCall.create({
      data: {
        task: record.task,
        provider: record.provider,
        model: record.model,
        attempt: record.attempt,
        latencyMs: Math.round(record.latencyMs),
        outcome: record.outcome,
        ...(record.jobId === undefined ? {} : { jobId: record.jobId }),
        ...(record.promptVersion === undefined
          ? {}
          : { promptVersion: record.promptVersion }),
        ...(record.fallbackFrom === undefined
          ? {}
          : { fallbackFrom: record.fallbackFrom }),
        ...(record.inputTokens === undefined
          ? {}
          : { inputTokens: record.inputTokens }),
        ...(record.outputTokens === undefined
          ? {}
          : { outputTokens: record.outputTokens }),
        ...(cost === undefined ? {} : { estimatedCostUsd: cost.toFixed(6) }),
      },
      select: { id: true },
    });
    return row.id;
  } catch (error) {
    logger.error(
      { err: error, aiProviderCall: fields },
      "could not write the AIProviderCall row",
    );
    return undefined;
  }
}

/** A Zod failure updates the attempt's own rows rather than adding one: one row per request, never two. */
export async function markCallsSchemaInvalid(
  callIds: readonly string[],
  client: LedgerClient = prisma,
): Promise<void> {
  if (callIds.length === 0) return;
  try {
    await client.aIProviderCall.updateMany({
      where: { id: { in: [...callIds] }, outcome: "ok" },
      data: { outcome: "schema_invalid" },
    });
  } catch (error) {
    logger.error(
      { err: error, callIds },
      "could not mark calls schema_invalid",
    );
  }
}
