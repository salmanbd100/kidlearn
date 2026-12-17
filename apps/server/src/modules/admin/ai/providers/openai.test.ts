import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ContentRefusedError } from "./types.js";

const sdk = vi.hoisted(() => ({
  chat: vi.fn(),
  image: vi.fn(),
  speech: vi.fn(),
  moderation: vi.fn(),
  options: [] as unknown[],
}));

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create: sdk.chat } };
    images = { generate: sdk.image };
    audio = { speech: { create: sdk.speech } };
    moderations = { create: sdk.moderation };
    constructor(options: unknown) {
      sdk.options.push(options);
    }
  },
}));

vi.mock("../../../../config/env.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../../../config/env.js")>();
  return { ...original, env: { ...original.env, OPENAI_API_KEY: "test-key" } };
});

const {
  openAiImageProvider,
  openAiModerationProvider,
  openAiTextProvider,
  openAiTtsProvider,
} = await import("./openai.js");

const REQUEST = {
  task: "quiz" as const,
  model: "gpt-test",
  system: "system",
  user: "user",
  schema: z
    .object({ prompt: z.string(), hint: z.string().optional() })
    .strict(),
  promptVersion: "unversioned",
};

function completion(message: Record<string, unknown>, finish_reason = "stop") {
  return {
    choices: [{ message: { refusal: null, ...message }, finish_reason }],
    usage: { prompt_tokens: 5, completion_tokens: 7 },
  };
}

beforeEach(() => {
  for (const fn of [sdk.chat, sdk.image, sdk.speech, sdk.moderation])
    fn.mockReset();
});

describe("openAiTextProvider", () => {
  it("asks for strict JSON named by the task and strips the nulls strict mode adds", async () => {
    sdk.chat.mockResolvedValue(
      completion({ content: '{"prompt":"2+2?","hint":null}' }),
    );

    const result = await openAiTextProvider.generateStructured(REQUEST);

    expect(result).toEqual({
      raw: { prompt: "2+2?" },
      usage: { inputTokens: 5, outputTokens: 7 },
      stopReason: "stop",
    });
    expect(sdk.chat.mock.calls[0]?.[0]).toMatchObject({
      model: "gpt-test",
      messages: [
        { role: "system", content: "system" },
        { role: "user", content: "user" },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "quiz",
          strict: true,
          schema: { required: ["prompt", "hint"] },
        },
      },
    });
    expect(sdk.options[0]).toMatchObject({ apiKey: "test-key", maxRetries: 0 });
  });

  it("reports a refusal", async () => {
    sdk.chat.mockResolvedValue(
      completion({ content: null, refusal: "I can't help with that" }),
    );

    const result = await openAiTextProvider.generateStructured(REQUEST);

    expect(result).toMatchObject({
      raw: null,
      stopReason: "refusal",
      refusal: "refusal: I can't help with that",
    });
  });

  it.each([
    ["length", { stopReason: "max_tokens" }],
    [
      "content_filter",
      { stopReason: "refusal", refusal: "finish_reason: content_filter" },
    ],
  ])("maps finish_reason %s", async (reason, expected) => {
    sdk.chat.mockResolvedValue(completion({ content: '{"prom' }, reason));

    expect(await openAiTextProvider.generateStructured(REQUEST)).toMatchObject({
      raw: null,
      ...expected,
    });
  });
});

describe("openAiImageProvider", () => {
  it("decodes the base64 image", async () => {
    sdk.image.mockResolvedValue({
      data: [{ b64_json: Buffer.from("png").toString("base64") }],
    });

    const image = await openAiImageProvider.generate({
      prompt: "a cat",
      model: "img",
    });

    expect(image).toEqual({ bytes: Buffer.from("png"), mimeType: "image/png" });
  });

  it("turns a policy rejection into a content refusal, which the router never falls back past", async () => {
    sdk.image.mockRejectedValue(
      Object.assign(new Error("blocked"), {
        status: 400,
        code: "moderation_blocked",
      }),
    );

    await expect(
      openAiImageProvider.generate({ prompt: "x", model: "img" }),
    ).rejects.toBeInstanceOf(ContentRefusedError);
  });

  it("leaves any other 400 as an SDK error", async () => {
    const error = Object.assign(new Error("bad size"), {
      status: 400,
      code: "invalid_value",
    });
    sdk.image.mockRejectedValue(error);

    await expect(
      openAiImageProvider.generate({ prompt: "x", model: "img" }),
    ).rejects.toBe(error);
  });
});

describe("openAiTtsProvider", () => {
  it("speaks English only", () => {
    expect(openAiTtsProvider.supports("en")).toBe(true);
    expect(openAiTtsProvider.supports("bn")).toBe(false);
  });

  it("returns mp3, like Cloud TTS", async () => {
    sdk.speech.mockResolvedValue({
      arrayBuffer: async () => new TextEncoder().encode("mp3").buffer,
    });

    const clip = await openAiTtsProvider.synthesize({
      text: "Hello",
      locale: "en",
    });

    expect(clip).toEqual({ audio: Buffer.from("mp3"), mimeType: "audio/mpeg" });
    expect(sdk.speech.mock.calls[0]?.[0]).toMatchObject({
      input: "Hello",
      response_format: "mp3",
    });
  });
});

describe("openAiModerationProvider", () => {
  it("lists the flagged categories", async () => {
    sdk.moderation.mockResolvedValue({
      results: [
        { flagged: true, categories: { violence: true, harassment: false } },
      ],
    });

    expect(await openAiModerationProvider.moderate("text")).toEqual({
      flagged: true,
      categories: ["violence"],
    });
  });
});
