import type { AIJobType } from "@kidlearn/db";
import { env } from "../../../config/env.js";
import { prisma } from "../../../config/prisma.js";
import { ApiError } from "../../../shared/errors/errors.js";
import {
  localDateIn,
  localDayStartUtc,
} from "../../../shared/utils/local-date.js";
import type { AiTask, ProviderId } from "./providers/types.js";

export type CostBucket = "text" | "audio" | "image";

const BUCKET_BY_TYPE = {
  lesson: "text",
  story: "text",
  quiz: "text",
  audio: "audio",
  image: "image",
} as const satisfies Record<AIJobType, CostBucket>;

const TYPES_BY_BUCKET: Record<CostBucket, AIJobType[]> = {
  text: [],
  audio: [],
  image: [],
};
for (const [type, bucket] of Object.entries(BUCKET_BY_TYPE)) {
  // Object.entries widens the key to string; BUCKET_BY_TYPE is exhaustive over AIJobType via `satisfies`.
  TYPES_BY_BUCKET[bucket].push(type as AIJobType);
}

/** Read at call time rather than frozen into a constant, so a test can pin it. */
function capFor(bucket: CostBucket): number {
  switch (bucket) {
    case "text":
      return env.AI_TEXT_JOBS_PER_DAY;
    case "audio":
      return env.AI_AUDIO_JOBS_PER_DAY;
    case "image":
      return env.AI_IMAGE_JOBS_PER_DAY;
  }
}

export function bucketFor(type: AIJobType): CostBucket {
  return BUCKET_BY_TYPE[type];
}

export function startOfTodayInAppTz(now: Date = new Date()): Date {
  return localDayStartUtc(env.APP_TIMEZONE, localDateIn(env.APP_TIMEZONE, now));
}

export interface DailyBudget {
  bucket: CostBucket;
  cap: number;
  used: number;
  remaining: number;
}

type BudgetReader = Pick<typeof prisma, "aIGenerationJob">;

export async function readDailyBudget(
  type: AIJobType,
  now?: Date,
  client: BudgetReader = prisma,
): Promise<DailyBudget> {
  const bucket = bucketFor(type);
  const cap = capFor(bucket);
  const used = await client.aIGenerationJob.count({
    where: {
      type: { in: TYPES_BY_BUCKET[bucket] },
      // MCP drafts are written on the admin's own subscription and have their own cap (`assertWithinMcpDraftCap`).
      source: "in_app",
      createdAt: { gte: startOfTodayInAppTz(now) },
      // A job that failed before its first call spent nothing; counting it would let an outage
      // burn the day's budget and lock the admin out of retrying. Failures after a call were billed.
      NOT: {
        status: "failed",
        rawOutput: { path: ["usage", "attempts"], equals: 0 },
      },
    },
  });

  return { bucket, cap, used, remaining: Math.max(cap - used, 0) };
}

export async function assertWithinDailyCap(
  type: AIJobType,
  pending = 1,
  client: BudgetReader = prisma,
): Promise<void> {
  const budget = await readDailyBudget(type, undefined, client);

  if (budget.used + pending > budget.cap) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      `Daily ${budget.bucket} generation cap (${budget.cap}) reached`,
      { bucket: budget.bucket, cap: budget.cap, used: budget.used, pending },
    );
  }
}

/** Tasks counted against a per-provider cap; the parent note has its own daily cap instead (spec 49 D5). */
export type ProviderCappedTask = Exclude<AiTask, "parentNote">;

/** Which provider cap a task's calls count against; the judge and moderation spend their provider's text quota. */
export const BUCKET_BY_TASK = {
  lesson: "text",
  explainer: "text",
  story: "text",
  quiz: "text",
  hints: "text",
  review: "text",
  moderation: "text",
  image: "image",
  tts: "audio",
} as const satisfies Record<ProviderCappedTask, CostBucket>;

function tasksIn(bucket: CostBucket): ProviderCappedTask[] {
  return Object.entries(BUCKET_BY_TASK).flatMap(([task, taskBucket]) =>
    // Object.entries widens the key to string; BUCKET_BY_TASK is exhaustive over ProviderCappedTask via `satisfies`.
    taskBucket === bucket ? [task as ProviderCappedTask] : [],
  );
}

export interface ParentNoteBudget {
  cap: number;
  used: number;
  remaining: number;
}

/**
 * Parent-note calls today across every provider (spec 49 D5). Kept out of the text bucket so the Monday run for every
 * child neither starves lesson generation's small free-tier caps nor is starved by them. `AI_PARENT_NOTES_PER_DAY=0`
 * turns the AI note off.
 */
export async function readParentNoteBudget(
  now?: Date,
  client: ProviderBudgetReader = prisma,
): Promise<ParentNoteBudget> {
  const cap = env.AI_PARENT_NOTES_PER_DAY;
  const used = await client.aIProviderCall.count({
    where: { task: "parentNote", createdAt: { gte: startOfTodayInAppTz(now) } },
  });
  return { cap, used, remaining: Math.max(cap - used, 0) };
}

/** `undefined` where the provider offers nothing in that bucket, so no cap applies. */
function providerCapFor(
  provider: ProviderId,
  bucket: CostBucket,
): number | undefined {
  switch (bucket) {
    case "text":
      return provider === "anthropic"
        ? env.AI_TEXT_JOBS_PER_DAY_ANTHROPIC
        : provider === "gemini"
          ? env.AI_TEXT_JOBS_PER_DAY_GEMINI
          : provider === "openai"
            ? env.AI_TEXT_JOBS_PER_DAY_OPENAI
            : undefined;
    case "image":
      return provider === "gemini"
        ? env.AI_IMAGE_JOBS_PER_DAY_GEMINI
        : provider === "openai"
          ? env.AI_IMAGE_JOBS_PER_DAY_OPENAI
          : undefined;
    case "audio":
      return provider === "google_tts"
        ? env.AI_AUDIO_JOBS_PER_DAY_GOOGLE_TTS
        : provider === "openai"
          ? env.AI_AUDIO_JOBS_PER_DAY_OPENAI
          : undefined;
  }
}

/** Every provider and bucket with a cap of its own; what the admin AI usage card reads today's use for. */
export const CAPPED_PROVIDER_BUCKETS = [
  { provider: "anthropic", bucket: "text" },
  { provider: "gemini", bucket: "text" },
  { provider: "openai", bucket: "text" },
  { provider: "gemini", bucket: "image" },
  { provider: "openai", bucket: "image" },
  { provider: "google_tts", bucket: "audio" },
  { provider: "openai", bucket: "audio" },
] as const satisfies readonly { provider: ProviderId; bucket: CostBucket }[];

export interface ProviderBudget {
  provider: ProviderId;
  bucket: CostBucket;
  cap: number;
  used: number;
  remaining: number;
}

type ProviderBudgetReader = Pick<typeof prisma, "aIProviderCall">;

/**
 * Calls, not jobs, to one provider today in one bucket (spec 45 D5): a provider's free quota is spent per request, and
 * a quiz is several. Every outcome counts — a 429 or a refusal was still a request the provider metered.
 */
export async function readProviderBudget(
  provider: ProviderId,
  bucket: CostBucket,
  now?: Date,
  client: ProviderBudgetReader = prisma,
): Promise<ProviderBudget> {
  const cap = providerCapFor(provider, bucket) ?? 0;
  const used = await client.aIProviderCall.count({
    where: {
      provider,
      task: { in: tasksIn(bucket) },
      createdAt: { gte: startOfTodayInAppTz(now) },
    },
  });
  return { provider, bucket, cap, used, remaining: Math.max(cap - used, 0) };
}

type McpBudgetReader = Pick<typeof prisma, "aIGenerationJob">;

export interface McpDraftBudget {
  cap: number;
  used: number;
  remaining: number;
}

export async function readMcpDraftBudget(
  adminId: string,
  client: McpBudgetReader = prisma,
  now?: Date,
): Promise<McpDraftBudget> {
  const cap = env.MCP_DRAFTS_PER_DAY;
  const used = await client.aIGenerationJob.count({
    where: {
      source: "mcp",
      requestedById: adminId,
      createdAt: { gte: startOfTodayInAppTz(now) },
    },
  });
  return { cap, used, remaining: Math.max(cap - used, 0) };
}

/** Per admin, unlike the generation buckets: what it protects is the reviewers' queue, and one admin's assistant can fill it. */
export async function assertWithinMcpDraftCap(
  adminId: string,
  client: McpBudgetReader = prisma,
): Promise<void> {
  const budget = await readMcpDraftBudget(adminId, client);
  if (budget.used >= budget.cap) {
    throw new ApiError(
      429,
      "RATE_LIMITED",
      `Daily MCP draft cap (${budget.cap}) reached`,
      { bucket: "mcp", cap: budget.cap, used: budget.used, pending: 1 },
    );
  }
}
