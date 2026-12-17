import { describe, expect, it, vi } from "vitest";
import { env } from "../../../config/env.js";
import { ApiError } from "../../../shared/errors/errors.js";
import { readCapabilities } from "./capabilities.js";
import { createRouter, DEFAULT_ROUTES } from "./providers/router.js";
import type {
  ProviderId,
  TextProvider,
  TextProviderId,
} from "./providers/types.js";
import { requireProvider } from "./require-provider.middleware.js";

function textProvider(id: TextProviderId, configured: boolean): TextProvider {
  return {
    id,
    isConfigured: () => configured,
    defaultModel: () => id,
    generateStructured: vi.fn(),
  };
}

/** A server whose only text key is the given provider's, on the default routes. */
function routerWithOnly(provider: TextProviderId) {
  return createRouter({
    registry: {
      text: {
        anthropic: textProvider("anthropic", provider === "anthropic"),
        gemini: textProvider("gemini", provider === "gemini"),
        openai: textProvider("openai", provider === "openai"),
      },
      image: {},
      tts: {},
      moderation: {},
    },
    routeFor: (task) => DEFAULT_ROUTES[task],
    record: async () => undefined,
    remainingToday: async () => 0,
    now: () => 0,
  });
}

function run(handler: ReturnType<typeof requireProvider>): unknown {
  const next = vi.fn();
  // The guard reads neither the request nor the response.
  handler({} as never, {} as never, next);
  return next.mock.calls[0]?.[0];
}

describe("requireProvider", () => {
  it.each(["anthropic", "gemini", "openai"] as const)(
    "lets every text task through on a server with only %s's key",
    (provider) => {
      const providers = routerWithOnly(provider);
      for (const task of ["lesson", "story", "quiz"] as const) {
        expect(
          run(requireProvider(task, providers)),
          `${task} on ${provider}`,
        ).toBeUndefined();
      }
    },
  );

  it("answers 503 AI_PROVIDER_NOT_CONFIGURED when no provider in the route has a key", () => {
    const providers = createRouter({
      registry: { text: {}, image: {}, tts: {}, moderation: {} },
      routeFor: () => [],
      record: async () => undefined,
      remainingToday: async () => 10,
      now: () => 0,
    });

    const error = run(requireProvider("lesson", providers));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      statusCode: 503,
      code: "AI_PROVIDER_NOT_CONFIGURED",
    });
  });

  it("does not answer for a spent cap, which the router skips past", () => {
    // `remainingToday` is 0 for every provider in routerWithOnly.
    expect(
      run(requireProvider("lesson", routerWithOnly("anthropic"))),
    ).toBeUndefined();
  });
});

describe("readCapabilities", () => {
  it("reports an Anthropic-only server as able to write text but not draw", () => {
    const config = {
      ...env,
      ANTHROPIC_API_KEY: "a",
      GEMINI_API_KEY: undefined,
      OPENAI_API_KEY: undefined,
    };
    const capabilities = readCapabilities(config, {
      isTaskConfigured: (task) => task !== "image",
    });

    expect(capabilities.text).toEqual({
      lesson: true,
      story: true,
      quiz: true,
    });
    expect(capabilities.image).toBe(false);
    expect(capabilities.narration).toBe(true);
    const configured = new Map<ProviderId, boolean>(
      capabilities.providers.map(({ id, configured }) => [id, configured]),
    );
    expect(Object.fromEntries(configured)).toEqual({
      anthropic: true,
      gemini: false,
      google_tts: true,
      openai: false,
    });
  });
});
