import type { Prisma } from "@kidlearn/db";
import type { AiUsage, PlatformOverview } from "@kidlearn/types";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import {
  addLocalDays,
  localDateIn,
  localDayStartUtc,
} from "../../shared/utils/local-date.js";
import { learningTimeWindow } from "../progress/learning-time.service.js";
import {
  CAPPED_PROVIDER_BUCKETS,
  readParentNoteBudget,
  readProviderBudget,
} from "./ai/rate-guard.js";

export async function getPlatformOverview(
  now = new Date(),
): Promise<PlatformOverview> {
  const day = learningTimeWindow("today", now, env.APP_TIMEZONE);
  const week = learningTimeWindow("week", now, env.APP_TIMEZONE);

  const [totalParents, totalChildren, lessonsCompletedThisWeek, activeToday] =
    await Promise.all([
      prisma.parent.count(),
      prisma.childProfile.count(),
      prisma.lessonProgress.count({
        where: { completedAt: { gte: week.from, lt: week.to } },
      }),
      // `groupBy`, not `findMany({ distinct })`: Prisma dedupes `distinct` in the query engine, so it would
      // pull every heartbeat of the day (one per 20–30s per child) just to count children.
      prisma.sessionEvent.groupBy({
        by: ["childId"],
        where: { occurredAt: { gte: day.from, lt: day.to } },
      }),
    ]);

  return {
    totalParents,
    totalChildren,
    lessonsCompletedThisWeek,
    dauToday: activeToday.length,
    generatedAt: now.toISOString(),
  };
}

export const AI_USAGE_DEFAULT_DAYS = 7;

interface CallRow {
  provider: string;
  task: string;
  model: string;
  outcome: string;
  fallbackFrom: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  estimatedCostUsd: Prisma.Decimal | null;
  latencyMs: number;
}

/** Linear interpolation between closest ranks — what Postgres' `percentile_cont` computes. */
export function percentile(
  sorted: readonly number[],
  fraction: number,
): number {
  if (sorted.length === 0) return 0;
  const rank = (sorted.length - 1) * fraction;
  const below = Math.floor(rank);
  const above = Math.ceil(rank);
  const low = sorted[below] ?? 0;
  const high = sorted[above] ?? low;
  return Math.round(low + (high - low) * (rank - below));
}

function sumCost(rows: readonly CallRow[]): number | null {
  const priced = rows.filter((row) => row.estimatedCostUsd !== null);
  if (priced.length === 0) return null;
  const total = priced.reduce(
    (sum, row) => sum + Number(row.estimatedCostUsd),
    0,
  );
  return Math.round(total * 1_000_000) / 1_000_000;
}

function groupBy<K extends string>(
  rows: readonly CallRow[],
  keyOf: (row: CallRow) => K,
): Map<K, CallRow[]> {
  const groups = new Map<K, CallRow[]>();
  for (const row of rows) {
    const key = keyOf(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return groups;
}

/**
 * The admin AI usage card (spec 49 Req. 3, FR-AI-14), from the `AIProviderCall` ledger over the last `days` local days,
 * today included. Aggregated here rather than with `percentile_cont` in SQL: backend.md §3 forbids raw SQL, and the
 * per-provider caps bound the ledger to a few hundred rows a day.
 */
export async function getAiUsage(
  days: number = AI_USAGE_DEFAULT_DAYS,
  now = new Date(),
): Promise<AiUsage> {
  const today = localDateIn(env.APP_TIMEZONE, now);
  const from = localDayStartUtc(
    env.APP_TIMEZONE,
    addLocalDays(today, 1 - days),
  );
  const to = localDayStartUtc(env.APP_TIMEZONE, addLocalDays(today, 1));

  const [rows, capsToday, parentNotes] = await Promise.all([
    prisma.aIProviderCall.findMany({
      where: { createdAt: { gte: from, lt: to } },
      select: {
        provider: true,
        task: true,
        model: true,
        outcome: true,
        fallbackFrom: true,
        inputTokens: true,
        outputTokens: true,
        estimatedCostUsd: true,
        latencyMs: true,
      },
    }),
    Promise.all(
      CAPPED_PROVIDER_BUCKETS.map(async ({ provider, bucket }) => {
        const budget = await readProviderBudget(provider, bucket, now);
        return { provider, bucket, used: budget.used, cap: budget.cap };
      }),
    ),
    readParentNoteBudget(now),
  ]);

  const byProvider = [...groupBy(rows, (row) => row.provider)]
    .map(([provider, calls]) => ({
      provider,
      calls: calls.length,
      inputTokens: calls.reduce((sum, row) => sum + (row.inputTokens ?? 0), 0),
      outputTokens: calls.reduce(
        (sum, row) => sum + (row.outputTokens ?? 0),
        0,
      ),
      estimatedCostUsd: sumCost(calls),
      failureRate:
        calls.filter((row) => row.outcome !== "ok").length / calls.length,
      fallbackRate:
        calls.filter((row) => row.fallbackFrom !== null).length / calls.length,
    }))
    .sort((a, b) => b.calls - a.calls || a.provider.localeCompare(b.provider));

  const byTask = [...groupBy(rows, (row) => `${row.task}\u0000${row.provider}`)]
    .map(([, calls]) => {
      const latencies = calls.map((row) => row.latencyMs).sort((a, b) => a - b);
      const first = calls[0];
      return {
        task: first?.task ?? "",
        provider: first?.provider ?? "",
        calls: calls.length,
        estimatedCostUsd: sumCost(calls),
        p50LatencyMs: percentile(latencies, 0.5),
        p95LatencyMs: percentile(latencies, 0.95),
      };
    })
    .sort(
      (a, b) =>
        a.task.localeCompare(b.task) || a.provider.localeCompare(b.provider),
    );

  const unpricedModels = [
    ...new Set(
      rows
        .filter((row) => row.estimatedCostUsd === null)
        .map((row) => `${row.provider}:${row.model}`),
    ),
  ].sort();

  return {
    window: { days, from: from.toISOString(), to: to.toISOString() },
    byProvider,
    byTask,
    capsToday,
    parentNotesToday: { used: parentNotes.used, cap: parentNotes.cap },
    unpricedModels,
    generatedAt: now.toISOString(),
  };
}
