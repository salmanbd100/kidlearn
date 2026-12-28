import type { AIProviderCallOutcome, Prisma } from "@kidlearn/db";
import { AiUsageResponseSchema } from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../app.js";
import { auth } from "../../config/auth.js";
import { prisma } from "../../config/prisma.js";
import { assertContract } from "../../openapi/assert-contract.js";
import { createSignedInAdmin } from "../../shared/testing/factories.js";
import request from "../../shared/testing/request.js";
import { getAiUsage, percentile } from "./analytics.service.js";

const OPERATION = "GET /api/admin/analytics/ai-usage";
const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date();

function call(
  overrides: Partial<Prisma.AIProviderCallUncheckedCreateInput> & {
    outcome?: AIProviderCallOutcome;
  } = {},
): Prisma.AIProviderCallUncheckedCreateInput {
  return {
    task: "lesson",
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    attempt: 1,
    latencyMs: 1000,
    outcome: "ok",
    inputTokens: 100,
    outputTokens: 50,
    estimatedCostUsd: "0.001000",
    createdAt: NOW,
    ...overrides,
  };
}

async function seed() {
  await prisma.aIProviderCall.createMany({
    data: [
      call({ latencyMs: 1000 }),
      call({ latencyMs: 2000 }),
      call({ latencyMs: 3000, outcome: "server_error", outputTokens: null }),
      // Gemini has no price: counted as unpriced, never as $0.
      call({
        task: "quiz",
        provider: "gemini",
        model: "gemini-3.6-flash",
        estimatedCostUsd: null,
        latencyMs: 500,
      }),
      call({
        task: "lesson",
        provider: "gemini",
        model: "gemini-3.6-flash",
        estimatedCostUsd: null,
        fallbackFrom: "anthropic",
        latencyMs: 700,
      }),
      call({
        task: "parentNote",
        provider: "gemini",
        model: "gemini-3.6-flash",
        estimatedCostUsd: null,
        outcome: "schema_invalid",
      }),
      // Twenty days ago: inside 30 days, outside 7.
      call({ createdAt: new Date(NOW.getTime() - 20 * DAY_MS) }),
      // Forty days ago: outside both.
      call({ createdAt: new Date(NOW.getTime() - 40 * DAY_MS) }),
    ],
  });
}

describe("percentile", () => {
  it("interpolates between ranks the way percentile_cont does", () => {
    expect(percentile([1000, 2000, 3000], 0.5)).toBe(2000);
    expect(percentile([1000, 2000, 3000], 0.95)).toBe(2900);
    expect(percentile([700], 0.95)).toBe(700);
    expect(percentile([], 0.5)).toBe(0);
  });
});

describe("getAiUsage", () => {
  it("aggregates the last 7 days per provider and per task", async () => {
    await seed();

    const usage = await getAiUsage(7, NOW);

    expect(usage.byProvider).toEqual([
      {
        provider: "anthropic",
        calls: 3,
        inputTokens: 300,
        outputTokens: 100,
        estimatedCostUsd: 0.003,
        failureRate: 1 / 3,
        fallbackRate: 0,
      },
      {
        provider: "gemini",
        calls: 3,
        inputTokens: 300,
        outputTokens: 150,
        estimatedCostUsd: null,
        failureRate: 1 / 3,
        fallbackRate: 1 / 3,
      },
    ]);
    expect(usage.byTask).toEqual([
      {
        task: "lesson",
        provider: "anthropic",
        calls: 3,
        estimatedCostUsd: 0.003,
        p50LatencyMs: 2000,
        p95LatencyMs: 2900,
      },
      {
        task: "lesson",
        provider: "gemini",
        calls: 1,
        estimatedCostUsd: null,
        p50LatencyMs: 700,
        p95LatencyMs: 700,
      },
      {
        task: "parentNote",
        provider: "gemini",
        calls: 1,
        estimatedCostUsd: null,
        p50LatencyMs: 1000,
        p95LatencyMs: 1000,
      },
      {
        task: "quiz",
        provider: "gemini",
        calls: 1,
        estimatedCostUsd: null,
        p50LatencyMs: 500,
        p95LatencyMs: 500,
      },
    ]);
    expect(usage.unpricedModels).toEqual(["gemini:gemini-3.6-flash"]);
  });

  it("widens to 30 days without reaching further back", async () => {
    await seed();

    const usage = await getAiUsage(30, NOW);

    expect(
      usage.byProvider.find(({ provider }) => provider === "anthropic")?.calls,
    ).toBe(4);
  });

  it("reports today's cap use per provider, with the parent note counted apart", async () => {
    await seed();

    const usage = await getAiUsage(7, NOW);

    // Lesson and quiz calls count against the text caps; the parent note does not (spec 49 D5).
    expect(usage.capsToday).toContainEqual(
      expect.objectContaining({ provider: "gemini", bucket: "text", used: 2 }),
    );
    expect(usage.capsToday).toContainEqual(
      expect.objectContaining({
        provider: "anthropic",
        bucket: "text",
        used: 3,
      }),
    );
    expect(usage.parentNotesToday.used).toBe(1);
  });
});

describe(OPERATION, () => {
  beforeEach(async () => {
    const admin = await createSignedInAdmin();
    // Real rows behind the session; only the cookie lookup is skipped, so the deep better-auth type is narrowed here.
    vi.spyOn(auth.api, "getSession").mockResolvedValue({
      user: { id: admin.authUserId },
      session: {
        id: "session-1",
        userId: admin.authUserId,
        createdAt: new Date(),
      },
    } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("answers the usage in its documented shape", async () => {
    await seed();

    const res = await request(app).get("/api/admin/analytics/ai-usage?days=30");

    expect(res.status).toBe(200);
    assertContract(AiUsageResponseSchema, res.body, OPERATION);
    expect(res.body.data.window.days).toBe(30);
  });

  it("defaults to 7 days on an empty ledger", async () => {
    const res = await request(app).get("/api/admin/analytics/ai-usage");

    expect(res.status).toBe(200);
    assertContract(AiUsageResponseSchema, res.body, OPERATION);
    expect(res.body.data).toMatchObject({
      window: { days: 7 },
      byProvider: [],
      byTask: [],
      unpricedModels: [],
    });
  });

  it("refuses any other window", async () => {
    const res = await request(app).get(
      "/api/admin/analytics/ai-usage?days=365",
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });
});
