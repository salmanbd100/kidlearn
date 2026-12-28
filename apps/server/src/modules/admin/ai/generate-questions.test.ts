// The Gemini client is mocked: external network boundaries are the one allowed mock (general.md §5).

import {
  QUIZ_POOL_BY_CLASS,
  QUIZ_QUESTION_TYPES,
  QUIZ_TIER_MINIMUM_BY_CLASS,
  validMcq,
} from "@kidlearn/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { generatedQuestion } from "../../../shared/testing/generation-fixtures.js";

const ai = vi.hoisted(() => ({ generateStructured: vi.fn() }));

vi.mock("./providers/gemini-text.js", () => ({
  generateStructured: ai.generateStructured,
}));

// The router records each call and reads today's count for the per-provider cap; the ledger stub holds those rows.
vi.mock("../../../config/prisma.js", async () => {
  const { providerCallLedgerStub } = await import(
    "../../../shared/testing/provider-call-stub.js"
  );
  return { prisma: { aIProviderCall: providerCallLedgerStub() } };
});

const { generateQuestions, newQuestionProgress, planQuestionPool } =
  await import("./generate-questions.js");

const USAGE = { inputTokens: 10, outputTokens: 20 };

function slots(...formats: (typeof QUIZ_QUESTION_TYPES)[number][]) {
  return formats.map((format) => ({ format, difficulty: "easy" as const }));
}

function run(overrides: Partial<Parameters<typeof generateQuestions>[0]> = {}) {
  return generateQuestions({
    system: "system prompt",
    plan: slots("mcq", "match_pair"),
    promptVersion: "quiz.v1",
    buildPrompt: ({ format }, position) =>
      `write question ${position} as ${format}`,
    ...overrides,
  });
}

beforeEach(() => {
  ai.generateStructured.mockReset();
  ai.generateStructured.mockResolvedValue({
    raw: validMcq,
    usage: USAGE,
    stopReason: "stop",
  });
});

describe("planQuestionPool", () => {
  it.each(
    Object.keys(QUIZ_POOL_BY_CLASS) as (keyof typeof QUIZ_POOL_BY_CLASS)[],
  )(
    "sizes %s's pool from its class, with every tier at its minimum and no tier one format",
    (grade) => {
      const plan = planQuestionPool(grade);
      expect(plan).toHaveLength(QUIZ_POOL_BY_CLASS[grade]);

      for (const difficulty of ["easy", "medium", "hard"]) {
        const tier = plan.filter((one) => one.difficulty === difficulty);
        expect(tier.length).toBeGreaterThanOrEqual(
          QUIZ_TIER_MINIMUM_BY_CLASS[grade],
        );
        expect(new Set(tier.map((one) => one.format)).size).toBeGreaterThan(1);
      }
    },
  );

  it("rotates through the four formats", () => {
    expect(planQuestionPool("CLASS_1", 6).map((one) => one.format)).toEqual([
      ...QUIZ_QUESTION_TYPES,
      "mcq",
      "match_pair",
    ]);
  });

  it("splits an override across the tiers, medium taking the first spare", () => {
    expect(planQuestionPool("CLASS_1", 5).map((one) => one.difficulty)).toEqual(
      ["easy", "easy", "medium", "medium", "hard"],
    );
  });
});

describe("generateQuestions", () => {
  it("makes one call per question", async () => {
    await run({ plan: slots("mcq", "drag_answer", "picture_select") });

    expect(ai.generateStructured).toHaveBeenCalledTimes(3);
  });

  it("asks each call for one format only, never the whole union", async () => {
    await run({ plan: slots("mcq", "match_pair") });

    const types = ai.generateStructured.mock.calls.map(
      ([call]) => call.outputSchema.innerType().shape.type.value,
    );
    expect(types).toEqual(["mcq", "match_pair"]);
  });

  it("numbers the prompts from one, so the model can vary what it asks", async () => {
    await run({ plan: slots("mcq", "match_pair") });

    expect(
      ai.generateStructured.mock.calls.map((call) => call[0].messages[0]),
    ).toEqual([
      { role: "user", content: "write question 1 as mcq" },
      { role: "user", content: "write question 2 as match_pair" },
    ]);
  });

  it("returns the questions in the order they were asked for", async () => {
    ai.generateStructured
      .mockResolvedValueOnce({
        raw: { n: 1 },
        usage: USAGE,
        stopReason: "stop",
      })
      .mockResolvedValueOnce({
        raw: { n: 2 },
        usage: USAGE,
        stopReason: "stop",
      });

    const result = await run();

    expect(result.questions).toEqual([{ n: 1 }, { n: 2 }]);
  });

  it("adds up what every call cost, because the job is billed for all of them", async () => {
    const result = await run({
      plan: slots("mcq", "match_pair", "drag_answer"),
    });

    expect(result.usage).toEqual({ inputTokens: 30, outputTokens: 60 });
  });

  it("asks a second time only for the question that failed, with its own errors", async () => {
    const plan = slots("mcq", "match_pair");
    const [mcq, matchPair] = plan.map(generatedQuestion);
    const progress = newQuestionProgress();
    const answer = (raw: unknown) => ({
      raw,
      usage: USAGE,
      stopReason: "stop",
    });
    ai.generateStructured
      .mockResolvedValueOnce(answer({ ...mcq, hints: [] }))
      .mockResolvedValueOnce(answer(matchPair))
      .mockResolvedValueOnce(answer(mcq));

    await run({ plan, progress });
    const second = await run({ plan, progress });

    expect(second.questions).toEqual([mcq, matchPair]);
    expect(second.usage).toEqual(USAGE);
    expect(second.prompts).toEqual({ "question 1": "write question 1 as mcq" });
    expect(ai.generateStructured).toHaveBeenCalledTimes(3);
    const { messages } = ai.generateStructured.mock.calls[2][0];
    expect(messages[0].content).toBe("write question 1 as mcq");
    expect(messages[1].content).toContain("- hints: ");
  });

  it("reports a plain stop when every call stopped cleanly", async () => {
    const result = await run();

    expect(result.stopReason).toBe("stop");
  });

  it("surfaces a refusal from any call, so the job is not retried for free", async () => {
    ai.generateStructured
      .mockResolvedValueOnce({
        raw: validMcq,
        usage: USAGE,
        stopReason: "stop",
      })
      .mockResolvedValueOnce({
        raw: null,
        usage: USAGE,
        stopReason: "refusal",
        refusal: "finishReason: SAFETY",
      });

    const result = await run();

    expect(result).toMatchObject({
      stopReason: "refusal",
      refusal: "finishReason: SAFETY",
    });
  });

  it("stops calling once one has refused, rather than paying for the rest", async () => {
    ai.generateStructured.mockResolvedValue({
      raw: null,
      usage: USAGE,
      stopReason: "refusal",
      refusal: "finishReason: SAFETY",
    });

    await run({ plan: slots("mcq", "match_pair", "drag_answer") });

    expect(ai.generateStructured).toHaveBeenCalledTimes(1);
  });

  it("surfaces a cut-off answer the same way", async () => {
    ai.generateStructured.mockResolvedValue({
      raw: null,
      usage: USAGE,
      stopReason: "max_tokens",
    });

    await expect(run()).resolves.toMatchObject({ stopReason: "max_tokens" });
  });
});
