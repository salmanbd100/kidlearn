import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const sdk = vi.hoisted(() => ({ create: vi.fn(), options: [] as unknown[] }));

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: sdk.create };
    constructor(options: unknown) {
      sdk.options.push(options);
    }
  },
}));

vi.mock("../../../../config/env.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../../../config/env.js")>();
  return {
    ...original,
    env: { ...original.env, ANTHROPIC_API_KEY: "test-key" },
  };
});

const { anthropicTextProvider } = await import("./anthropic.js");

const REQUEST = {
  task: "lesson" as const,
  model: "claude-sonnet-5-5",
  system: "system",
  user: "user",
  schema: z.object({ title: z.string() }).strict(),
  promptVersion: "unversioned",
};

function message(overrides: Record<string, unknown>) {
  return {
    content: [{ type: "text", text: '{"title":"Hi"}' }],
    usage: { input_tokens: 11, output_tokens: 22 },
    stop_reason: "end_turn",
    ...overrides,
  };
}

beforeEach(() => {
  sdk.create.mockReset();
});

describe("anthropicTextProvider", () => {
  it("asks for JSON output against the strict schema, with no SDK retries", async () => {
    sdk.create.mockResolvedValue(message({}));

    const result = await anthropicTextProvider.generateStructured(REQUEST);

    expect(result).toEqual({
      raw: { title: "Hi" },
      usage: { inputTokens: 11, outputTokens: 22 },
      stopReason: "stop",
    });
    expect(sdk.create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-sonnet-5-5",
        system: "system",
        messages: [{ role: "user", content: "user" }],
        output_config: expect.objectContaining({
          format: {
            type: "json_schema",
            schema: expect.objectContaining({
              type: "object",
              additionalProperties: false,
            }),
          },
        }),
      }),
    );
    expect(sdk.create.mock.calls[0]?.[0]).not.toHaveProperty("tool_choice");
    expect(sdk.options[0]).toMatchObject({ apiKey: "test-key", maxRetries: 0 });
  });

  it("sends retry feedback as a second user message", async () => {
    sdk.create.mockResolvedValue(message({}));

    await anthropicTextProvider.generateStructured({
      ...REQUEST,
      feedback: "fix the title",
    });

    expect(sdk.create.mock.calls[0]?.[0]).toMatchObject({
      messages: [
        { role: "user", content: "user" },
        { role: "user", content: "fix the title" },
      ],
    });
  });

  it("reports a refusal with its category instead of a schema failure", async () => {
    sdk.create.mockResolvedValue(
      message({
        content: [],
        stop_reason: "refusal",
        stop_details: {
          category: "general_harms",
          explanation: "not for children",
        },
      }),
    );

    const result = await anthropicTextProvider.generateStructured(REQUEST);

    expect(result).toMatchObject({
      raw: null,
      stopReason: "refusal",
      refusal: "stop_reason: refusal (general_harms: not for children)",
    });
  });

  it.each(["max_tokens", "model_context_window_exceeded"])(
    "maps %s to max_tokens",
    async (stop_reason) => {
      sdk.create.mockResolvedValue(
        message({ stop_reason, content: [{ type: "text", text: '{"tit' }] }),
      );

      const result = await anthropicTextProvider.generateStructured(REQUEST);

      // Truncated JSON is a null answer for runGenerationJob to judge, never a throw.
      expect(result).toMatchObject({ raw: null, stopReason: "max_tokens" });
    },
  );

  it("lets an SDK error through for the router to classify", async () => {
    const error = Object.assign(new Error("overloaded"), { status: 529 });
    sdk.create.mockRejectedValue(error);

    await expect(
      anthropicTextProvider.generateStructured(REQUEST),
    ).rejects.toBe(error);
  });
});
