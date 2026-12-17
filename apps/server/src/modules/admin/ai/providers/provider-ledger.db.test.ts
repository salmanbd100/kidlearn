import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { prisma } from "../../../../config/prisma.js";
import { readProviderBudget } from "../rate-guard.js";
import { runGenerationJob } from "../run-generation-job.js";
import { recordProviderCall } from "./record-call.js";
import { createRouter, DEFAULT_ROUTES } from "./router.js";
import {
  ProviderError,
  type TextProvider,
  type TextProviderId,
} from "./types.js";

// `env` is frozen at import, so the cap is pinned before it is read.
vi.hoisted(() => {
  process.env.AI_TEXT_JOBS_PER_DAY_GEMINI = "2";
});

function textProvider(
  id: TextProviderId,
  generate: TextProvider["generateStructured"],
): TextProvider {
  return {
    id,
    isConfigured: () => true,
    defaultModel: () => `${id}-model`,
    generateStructured: generate,
  };
}

/** The production router's ledger and budget, over fake providers. */
function routerOver(text: Partial<Record<TextProviderId, TextProvider>>) {
  return createRouter({
    registry: { text, image: {}, tts: {}, moderation: {} },
    routeFor: (task) => DEFAULT_ROUTES[task],
    record: (record) => recordProviderCall(record),
    remainingToday: async (provider) =>
      (await readProviderBudget(provider, "text")).remaining,
    now: () => 0,
  });
}

const Schema = z.object({ title: z.string() }).strict();

describe("the provider ledger", () => {
  it("keeps every call of a job that failed, with the rejected answers marked schema_invalid", async () => {
    const router = routerOver({
      anthropic: textProvider("anthropic", async () => {
        throw new ProviderError("rate_limited", "429");
      }),
      gemini: textProvider("gemini", async () => ({
        raw: { wrong: true },
        usage: { inputTokens: 3, outputTokens: 4 },
        stopReason: "stop",
      })),
    });

    const result = await runGenerationJob({
      type: "lesson",
      input: {},
      schema: Schema,
      generate: (feedback, scope) =>
        router.text(
          "lesson",
          {
            system: "s",
            user: "u",
            schema: Schema,
            ...(feedback === undefined ? {} : { feedback }),
          },
          { scope },
        ),
      persist: async () => ({}),
    });

    expect(result.status).toBe("failed");
    const calls = await prisma.aIProviderCall.findMany({
      where: { jobId: result.jobId },
      orderBy: [{ attempt: "asc" }, { createdAt: "asc" }],
      select: {
        attempt: true,
        provider: true,
        outcome: true,
        fallbackFrom: true,
      },
    });
    expect(calls).toEqual([
      {
        attempt: 1,
        provider: "anthropic",
        outcome: "rate_limited",
        fallbackFrom: null,
      },
      {
        attempt: 1,
        provider: "gemini",
        outcome: "schema_invalid",
        fallbackFrom: "anthropic",
      },
      // The retry is pinned to the provider whose answer the feedback is about.
      {
        attempt: 2,
        provider: "gemini",
        outcome: "schema_invalid",
        fallbackFrom: null,
      },
    ]);
  });

  it("outlives its job: deleting the job keeps the rows, unlinked", async () => {
    const job = await prisma.aIGenerationJob.create({
      data: { type: "lesson", input: {}, status: "failed" },
    });
    const callId = await recordProviderCall({
      task: "lesson",
      provider: "gemini",
      model: "gemini-model",
      attempt: 1,
      promptVersion: "unversioned",
      jobId: job.id,
      latencyMs: 1,
      outcome: "ok",
    });

    await prisma.aIGenerationJob.delete({ where: { id: job.id } });

    expect(callId).toBeDefined();
    const row = await prisma.aIProviderCall.findUniqueOrThrow({
      where: { id: callId },
    });
    expect(row.jobId).toBeNull();
  });
});

describe("readProviderBudget", () => {
  it("counts today's calls per provider and bucket, and the router moves on once one is spent", async () => {
    for (const task of ["lesson", "quiz"] as const) {
      await recordProviderCall({
        task,
        provider: "gemini",
        model: "gemini-model",
        attempt: 1,
        promptVersion: "unversioned",
        latencyMs: 1,
        outcome: "ok",
      });
    }
    // Another bucket and another provider: neither counts against Gemini's text cap.
    await recordProviderCall({
      task: "image",
      provider: "gemini",
      model: "gemini-image",
      attempt: 1,
      promptVersion: "unversioned",
      latencyMs: 1,
      outcome: "ok",
    });
    await recordProviderCall({
      task: "lesson",
      provider: "anthropic",
      model: "anthropic-model",
      attempt: 1,
      promptVersion: "unversioned",
      latencyMs: 1,
      outcome: "ok",
    });

    expect(await readProviderBudget("gemini", "text")).toMatchObject({
      cap: 2,
      used: 2,
      remaining: 0,
    });

    const openai = vi.fn(async () => ({
      raw: { title: "ok" },
      usage: { inputTokens: 1, outputTokens: 1 },
      stopReason: "stop" as const,
    }));
    const gemini = vi.fn();
    const router = routerOver({
      gemini: textProvider("gemini", gemini),
      openai: textProvider("openai", openai),
    });

    await router.text("quiz", { system: "s", user: "u", schema: Schema });

    expect(gemini).not.toHaveBeenCalled();
    expect(openai).toHaveBeenCalledOnce();
  });
});
