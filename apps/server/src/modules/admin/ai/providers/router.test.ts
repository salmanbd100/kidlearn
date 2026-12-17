import type { Locale } from "@kidlearn/types";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { env } from "../../../../config/env.js";
import { ApiError } from "../../../../shared/errors/errors.js";
import type { StructuredGeneration } from "../types.js";
import type { ProviderCallRecord } from "./record-call.js";
import {
  createRouter,
  DEFAULT_ROUTES,
  newCallScope,
  type ProviderRegistry,
  routeFor,
} from "./router.js";
import {
  type AiTask,
  ContentRefusedError,
  type ImageProvider,
  ProviderError,
  type ProviderId,
  type TextProvider,
  type TextProviderId,
  type TtsProvider,
} from "./types.js";

function answer(
  overrides: Partial<StructuredGeneration> = {},
): StructuredGeneration {
  return {
    raw: { ok: true },
    usage: { inputTokens: 10, outputTokens: 20 },
    stopReason: "stop",
    ...overrides,
  };
}

function textProvider(
  id: TextProviderId,
  generate: TextProvider["generateStructured"] = async () => answer(),
  configured = true,
): TextProvider {
  return {
    id,
    isConfigured: () => configured,
    defaultModel: () => `${id}-model`,
    generateStructured: vi.fn(generate),
  };
}

function imageProvider(
  id: ProviderId,
  generate: ImageProvider["generate"],
): ImageProvider {
  return {
    id,
    isConfigured: () => true,
    defaultModel: () => `${id}-image`,
    generate: vi.fn(generate),
  };
}

function ttsProvider(id: ProviderId, locales: readonly Locale[]): TtsProvider {
  return {
    id,
    isConfigured: () => true,
    defaultModel: () => `${id}-tts`,
    supports: (locale) => locales.includes(locale),
    synthesize: vi.fn(async () => ({
      audio: Buffer.from(id),
      mimeType: "audio/mpeg",
    })),
  };
}

function setup(
  registry: Partial<ProviderRegistry>,
  options: {
    routes?: Partial<Record<AiTask, readonly ProviderId[]>>;
    remaining?: Partial<Record<ProviderId, number>>;
  } = {},
) {
  const records: ProviderCallRecord[] = [];
  const router = createRouter({
    registry: { text: {}, image: {}, tts: {}, moderation: {}, ...registry },
    routeFor: (task) => options.routes?.[task] ?? DEFAULT_ROUTES[task],
    record: async (record) => {
      records.push(record);
      return `call-${records.length}`;
    },
    remainingToday: async (provider) => options.remaining?.[provider] ?? 10,
    now: () => 0,
  });
  return { router, records };
}

const CALL = { system: "s", user: "u", schema: z.object({ ok: z.boolean() }) };

async function apiError(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof ApiError))
    throw new Error(`expected an ApiError, got ${String(error)}`);
  return error;
}

describe("router.text", () => {
  it("answers from the first provider in the chain and records one ok call", async () => {
    const anthropic = textProvider("anthropic");
    const gemini = textProvider("gemini");
    const { router, records } = setup({ text: { anthropic, gemini } });
    const scope = newCallScope("job-1");

    await router.text("lesson", CALL, { scope });

    expect(gemini.generateStructured).not.toHaveBeenCalled();
    expect(records).toEqual([
      expect.objectContaining({
        task: "lesson",
        provider: "anthropic",
        model: "anthropic-model",
        outcome: "ok",
        jobId: "job-1",
        attempt: 1,
        promptVersion: "unversioned",
        inputTokens: 10,
        outputTokens: 20,
      }),
    ]);
    expect(scope.answers).toEqual([
      {
        task: "lesson",
        provider: "anthropic",
        model: "anthropic-model",
        callId: "call-1",
      },
    ]);
  });

  it.each([
    ["rate_limited", new ProviderError("rate_limited", "429")],
    ["server_error", Object.assign(new Error("boom"), { status: 503 })],
    ["timeout", new ProviderError("timeout", "slow")],
  ])(
    "falls back on %s and records which provider it fell back from",
    async (kind, thrown) => {
      const anthropic = textProvider("anthropic", async () => {
        throw thrown;
      });
      const gemini = textProvider("gemini");
      const { router, records } = setup({ text: { anthropic, gemini } });
      const scope = newCallScope();

      await router.text("lesson", CALL, { scope });

      expect(
        records.map(({ provider, outcome }) => [provider, outcome]),
      ).toEqual([
        ["anthropic", kind],
        ["gemini", "ok"],
      ]);
      expect(records[1]).toMatchObject({ fallbackFrom: "anthropic" });
      expect(scope.answers[0]).toMatchObject({
        provider: "gemini",
        fallbackFrom: "anthropic",
      });
    },
  );

  it("returns a refusal as an answer without asking another provider (FR-AI-11)", async () => {
    const anthropic = textProvider("anthropic", async () =>
      answer({ stopReason: "refusal", refusal: "no" }),
    );
    const gemini = textProvider("gemini");
    const { router, records } = setup({ text: { anthropic, gemini } });

    const result = await router.text("lesson", CALL);

    expect(result.stopReason).toBe("refusal");
    expect(gemini.generateStructured).not.toHaveBeenCalled();
    expect(records).toEqual([expect.objectContaining({ outcome: "refusal" })]);
  });

  it("does not fall back on max_tokens", async () => {
    const anthropic = textProvider("anthropic", async () =>
      answer({ stopReason: "max_tokens" }),
    );
    const gemini = textProvider("gemini");
    const { router, records } = setup({ text: { anthropic, gemini } });

    await router.text("lesson", CALL);

    expect(gemini.generateStructured).not.toHaveBeenCalled();
    expect(records).toEqual([
      expect.objectContaining({ outcome: "max_tokens" }),
    ]);
  });

  it("throws a client error rather than letting another provider hide it", async () => {
    const anthropic = textProvider("anthropic", async () => {
      throw Object.assign(new Error("bad request"), { status: 400 });
    });
    const gemini = textProvider("gemini");
    const { router, records } = setup({ text: { anthropic, gemini } });

    await expect(router.text("lesson", CALL)).rejects.toMatchObject({
      kind: "client_error",
    });
    expect(gemini.generateStructured).not.toHaveBeenCalled();
    expect(records).toEqual([
      expect.objectContaining({ outcome: "client_error" }),
    ]);
  });

  it("skips an unconfigured provider without a ledger row", async () => {
    const anthropic = textProvider("anthropic", undefined, false);
    const gemini = textProvider("gemini");
    const { router, records } = setup({ text: { anthropic, gemini } });

    await router.text("lesson", CALL);

    expect(anthropic.generateStructured).not.toHaveBeenCalled();
    expect(records).toEqual([expect.objectContaining({ provider: "gemini" })]);
    // Skipping a provider that never had a key is routing, not a fallback.
    expect(records[0]).not.toHaveProperty("fallbackFrom");
  });

  it("skips a provider whose daily cap is spent", async () => {
    const anthropic = textProvider("anthropic");
    const gemini = textProvider("gemini");
    const { router } = setup(
      { text: { anthropic, gemini } },
      { remaining: { anthropic: 0 } },
    );

    await router.text("lesson", CALL);

    expect(anthropic.generateStructured).not.toHaveBeenCalled();
    expect(gemini.generateStructured).toHaveBeenCalledOnce();
  });

  it("answers 503 AI_PROVIDER_NOT_CONFIGURED when no provider in the chain has a key", async () => {
    const { router } = setup({
      text: {
        anthropic: textProvider("anthropic", undefined, false),
        gemini: textProvider("gemini", undefined, false),
      },
    });

    const error = await apiError(router.text("lesson", CALL));

    expect(error.statusCode).toBe(503);
    expect(error.code).toBe("AI_PROVIDER_NOT_CONFIGURED");
  });

  it("answers 429 when every configured provider has spent its cap", async () => {
    const { router } = setup(
      {
        text: {
          anthropic: textProvider("anthropic"),
          gemini: textProvider("gemini", undefined, false),
        },
      },
      { remaining: { anthropic: 0 } },
    );

    const error = await apiError(router.text("lesson", CALL));

    expect(error.statusCode).toBe(429);
    expect(error.code).toBe("RATE_LIMITED");
  });

  it("answers 503 AI_PROVIDER_UNAVAILABLE naming each provider's reason when every one failed", async () => {
    const down = async () => {
      throw new ProviderError("server_error", "down");
    };
    const { router } = setup({
      text: {
        anthropic: textProvider("anthropic", down),
        gemini: textProvider("gemini", down),
      },
    });

    const error = await apiError(router.text("lesson", CALL));

    expect(error.statusCode).toBe(503);
    expect(error.code).toBe("AI_PROVIDER_UNAVAILABLE");
    expect(error.message).toContain("anthropic — server_error");
    expect(error.message).toContain("gemini — server_error");
  });

  it("sends a pinned task only to the provider it is pinned to", async () => {
    const anthropic = textProvider("anthropic");
    const gemini = textProvider("gemini");
    const { router } = setup({ text: { anthropic, gemini } });
    const scope = newCallScope();
    scope.pins.lesson = "gemini";

    await router.text("lesson", CALL, { scope });

    expect(anthropic.generateStructured).not.toHaveBeenCalled();
    expect(gemini.generateStructured).toHaveBeenCalledOnce();
  });

  it("never calls an excluded provider", async () => {
    const anthropic = textProvider("anthropic");
    const openai = textProvider("openai");
    const { router } = setup({ text: { anthropic, openai } });

    await router.text("review", CALL, { exclude: ["anthropic"] });

    expect(anthropic.generateStructured).not.toHaveBeenCalled();
    expect(openai.generateStructured).toHaveBeenCalledOnce();
  });

  it("passes retry feedback and the prompt version through to the provider", async () => {
    const anthropic = textProvider("anthropic");
    const { router, records } = setup(
      { text: { anthropic } },
      { routes: { lesson: ["anthropic"] } },
    );

    await router.text(
      "lesson",
      { ...CALL, feedback: "fix it" },
      { promptVersion: "lesson@3" },
    );

    expect(anthropic.generateStructured).toHaveBeenCalledWith(
      expect.objectContaining({
        feedback: "fix it",
        promptVersion: "lesson@3",
        model: "anthropic-model",
      }),
    );
    expect(records[0]).toMatchObject({ promptVersion: "lesson@3" });
  });
});

describe("router.image", () => {
  it("does not fall back past a content refusal", async () => {
    const gemini = imageProvider("gemini", async () => {
      throw new ContentRefusedError("blocked");
    });
    const openai = imageProvider("openai", async () => ({
      bytes: Buffer.from(""),
      mimeType: "image/png",
    }));
    const { router, records } = setup({ image: { gemini, openai } });

    await expect(router.image("a cat")).rejects.toBeInstanceOf(
      ContentRefusedError,
    );
    expect(openai.generate).not.toHaveBeenCalled();
    expect(records).toEqual([
      expect.objectContaining({ provider: "gemini", outcome: "refusal" }),
    ]);
  });

  it("falls back to the next image provider on a rate limit", async () => {
    const gemini = imageProvider("gemini", async () => {
      throw Object.assign(new Error("quota"), { status: 429 });
    });
    const openai = imageProvider("openai", async () => ({
      bytes: Buffer.from("png"),
      mimeType: "image/png",
    }));
    const { router } = setup({ image: { gemini, openai } });

    const image = await router.image("a cat");

    expect(image.bytes.toString()).toBe("png");
  });
});

describe("router.tts", () => {
  it("skips a provider that does not speak the clip's locale", async () => {
    const openai = ttsProvider("openai", ["en"]);
    const google = ttsProvider("google_tts", ["en", "bn"]);
    const { router } = setup(
      { tts: { openai, google_tts: google } },
      { routes: { tts: ["openai", "google_tts"] } },
    );

    const clip = await router.tts({ text: "নমস্কার", locale: "bn" });

    expect(openai.synthesize).not.toHaveBeenCalled();
    expect(clip.audio.toString()).toBe("google_tts");
  });

  it("meters characters as the input", async () => {
    const { router, records } = setup({
      tts: { google_tts: ttsProvider("google_tts", ["en"]) },
    });

    await router.tts({ text: "Hello", locale: "en" });

    expect(records[0]).toMatchObject({ inputTokens: 5 });
  });
});

describe("isTaskConfigured", () => {
  it("is true when any provider in the route has a key, whatever its cap", () => {
    const { router } = setup(
      {
        text: {
          anthropic: textProvider("anthropic", undefined, false),
          gemini: textProvider("gemini"),
        },
      },
      { remaining: { gemini: 0 } },
    );

    expect(router.isTaskConfigured("lesson")).toBe(true);
  });

  it("is false when no provider in the route has a key", () => {
    const { router } = setup(
      { text: { openai: textProvider("openai") } },
      { routes: { lesson: ["anthropic"] } },
    );

    expect(router.isTaskConfigured("lesson")).toBe(false);
  });
});

describe("routeFor", () => {
  it("uses the default chain unless AI_ROUTE_<TASK> overrides it", () => {
    expect(routeFor("lesson", { ...env, AI_ROUTE_LESSON: undefined })).toEqual(
      DEFAULT_ROUTES.lesson,
    );
    expect(routeFor("lesson", { ...env, AI_ROUTE_LESSON: ["gemini"] })).toEqual(
      ["gemini"],
    );
  });
});
