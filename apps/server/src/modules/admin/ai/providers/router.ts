import type { Locale } from "@kidlearn/types";
import type { ZodTypeAny } from "zod";
import { type Env, env } from "../../../../config/env.js";
import { ApiError } from "../../../../shared/errors/errors.js";
import {
  BUCKET_BY_TASK,
  readParentNoteBudget,
  readProviderBudget,
} from "../rate-guard.js";
import type { StructuredGeneration } from "../types.js";
import { anthropicTextProvider } from "./anthropic.js";
import { googleTtsProvider } from "./cloud-tts.js";
import { geminiImageProvider, geminiTextProvider } from "./gemini.js";
import {
  openAiImageProvider,
  openAiModerationProvider,
  openAiTextProvider,
  openAiTtsProvider,
} from "./openai.js";
import { toProviderError } from "./provider-errors.js";
import {
  type CallOutcome,
  type ProviderCallRecord,
  recordProviderCall,
} from "./record-call.js";
import {
  type AiTask,
  ContentRefusedError,
  type GeneratedAudio,
  type GeneratedImage,
  type ImageProvider,
  type ModerationProvider,
  type ModerationResult,
  type ProviderId,
  type TextProvider,
  type TtsProvider,
  UNVERSIONED_PROMPT,
} from "./types.js";

/** The reviewed defaults (ai-integration-guide §5.3); `AI_ROUTE_<TASK>` replaces a chain without a deploy (spec 45 D3). */
export const DEFAULT_ROUTES: Record<AiTask, readonly ProviderId[]> = {
  // OpenAI last, beyond the guide's two: without it an OpenAI-only server could not write a lesson (FR-AI-11).
  lesson: ["anthropic", "gemini", "openai"],
  explainer: ["anthropic", "gemini", "openai"],
  story: ["anthropic", "gemini", "openai"],
  quiz: ["gemini", "openai", "anthropic"],
  hints: ["gemini", "openai", "anthropic"],
  parentNote: ["gemini", "anthropic", "openai"],
  image: ["gemini", "openai"],
  // OpenAI only where it supports the clip's locale: English.
  tts: ["google_tts", "openai"],
  // The judge passes `exclude: [authorProvider]` (review/judge.ts).
  review: ["anthropic", "openai", "gemini"],
  moderation: ["openai"],
};

const ROUTE_ENV: Record<AiTask, keyof Env> = {
  lesson: "AI_ROUTE_LESSON",
  explainer: "AI_ROUTE_EXPLAINER",
  story: "AI_ROUTE_STORY",
  quiz: "AI_ROUTE_QUIZ",
  hints: "AI_ROUTE_HINTS",
  parentNote: "AI_ROUTE_PARENT_NOTE",
  image: "AI_ROUTE_IMAGE",
  tts: "AI_ROUTE_TTS",
  review: "AI_ROUTE_REVIEW",
  moderation: "AI_ROUTE_MODERATION",
};

export type Capability = "text" | "image" | "tts" | "moderation";

export function capabilityOf(task: AiTask): Capability {
  switch (task) {
    case "image":
      return "image";
    case "tts":
      return "tts";
    case "moderation":
      return "moderation";
    default:
      return "text";
  }
}

export interface ProviderRegistry {
  text: Partial<Record<ProviderId, TextProvider>>;
  image: Partial<Record<ProviderId, ImageProvider>>;
  tts: Partial<Record<ProviderId, TtsProvider>>;
  moderation: Partial<Record<ProviderId, ModerationProvider>>;
}

export const PROVIDERS: ProviderRegistry = {
  text: {
    anthropic: anthropicTextProvider,
    gemini: geminiTextProvider,
    openai: openAiTextProvider,
  },
  image: { gemini: geminiImageProvider, openai: openAiImageProvider },
  tts: { google_tts: googleTtsProvider, openai: openAiTtsProvider },
  moderation: { openai: openAiModerationProvider },
};

/** Which providers offer each capability; env.ts checks every `AI_ROUTE_*` entry against it. */
export function providersOffering(
  capability: Capability,
  registry: ProviderRegistry = PROVIDERS,
): ProviderId[] {
  const offered: Partial<Record<ProviderId, unknown>> = registry[capability];
  return Object.keys(offered).filter(
    (id): id is ProviderId => offered[id as ProviderId] !== undefined, // keys of a ProviderId-keyed record
  );
}

/** One generation job's view of the router: which attempt it is on, and who answered. */
export interface CallScope {
  jobId?: string;
  attempt: number;
  /** Set by runGenerationJob for a retry: the feedback is about that provider's answer, so it goes back to it. */
  pins: Partial<Record<AiTask, ProviderId>>;
  /** Every call that answered in the current attempt, in order. */
  answers: Answer[];
}

export interface Answer {
  task: AiTask;
  provider: ProviderId;
  model: string;
  fallbackFrom?: ProviderId;
  /** Undefined when the ledger write failed; record-call.ts logs that. */
  callId?: string;
}

export function newCallScope(jobId?: string): CallScope {
  return {
    ...(jobId === undefined ? {} : { jobId }),
    attempt: 1,
    pins: {},
    answers: [],
  };
}

export interface CallOptions {
  scope?: CallScope;
  /** Providers this call must not use — the review judge excludes the author's provider. */
  exclude?: readonly ProviderId[];
  promptVersion?: string;
  /** Replaces the ledger write, for calls made before their job row exists (providers/call-buffer.ts). */
  record?: (record: ProviderCallRecord) => Promise<string | undefined>;
  /** Once aborted no further provider is asked; a request already sent is left to finish and be recorded. */
  signal?: AbortSignal;
}

export interface TextCall {
  system: string;
  user: string;
  schema: ZodTypeAny;
  feedback?: string;
}

interface Invocation<T> {
  value: T;
  outcome: CallOutcome;
  inputTokens?: number;
  outputTokens?: number;
}

interface Candidate {
  id: ProviderId;
  isConfigured(): boolean;
  defaultModel(): string;
}

export interface RouterDeps {
  registry: ProviderRegistry;
  routeFor(task: AiTask): readonly ProviderId[];
  record(record: ProviderCallRecord): Promise<string | undefined>;
  /** Calls left today for this provider in the task's cost bucket (rate-guard.ts); the parent note's cap is global. */
  remainingToday(provider: ProviderId, task: AiTask): Promise<number>;
  now(): number;
}

export type Router = ReturnType<typeof createRouter>;

export function createRouter(deps: RouterDeps) {
  function chainFor<P extends Candidate>(
    task: AiTask,
    providers: Partial<Record<ProviderId, P>>,
    options: CallOptions,
    accepts: (provider: P) => boolean = () => true,
  ): P[] {
    const pinned = options.scope?.pins[task];
    const route = pinned === undefined ? deps.routeFor(task) : [pinned];
    return route.flatMap((id) => {
      const provider = providers[id];
      if (provider === undefined || options.exclude?.includes(id)) return [];
      return accepts(provider) ? [provider] : [];
    });
  }

  /** Walks the chain with the rules of ai-integration-guide §5.7; the fallback table there is this function. */
  async function walk<P extends Candidate, T>(
    task: AiTask,
    chain: readonly P[],
    options: CallOptions,
    invoke: (provider: P, model: string) => Promise<Invocation<T>>,
  ): Promise<T> {
    const record = options.record ?? deps.record;
    const reasons: { provider: ProviderId; reason: string }[] = [];
    let configured = 0;
    let capped = 0;
    let fallbackFrom: ProviderId | undefined;

    for (const provider of chain) {
      options.signal?.throwIfAborted();
      if (!provider.isConfigured()) {
        reasons.push({ provider: provider.id, reason: "not configured" });
        continue;
      }
      configured += 1;
      if ((await deps.remainingToday(provider.id, task)) <= 0) {
        capped += 1;
        reasons.push({ provider: provider.id, reason: "daily cap spent" });
        continue;
      }

      const model = provider.defaultModel();
      const started = deps.now();
      const base = {
        task,
        provider: provider.id,
        model,
        attempt: options.scope?.attempt ?? 1,
        promptVersion: options.promptVersion ?? UNVERSIONED_PROMPT,
        ...(options.scope?.jobId === undefined
          ? {}
          : { jobId: options.scope.jobId }),
        ...(fallbackFrom === undefined ? {} : { fallbackFrom }),
      };

      let result: Invocation<T>;
      try {
        result = await invoke(provider, model);
      } catch (error) {
        const mapped = toProviderError(provider.id, error);
        const latencyMs = deps.now() - started;

        if (mapped instanceof ContentRefusedError) {
          await record({ ...base, latencyMs, outcome: "refusal" });
          // FR-AI-11: a refusal is a judgement about the content, so no other provider is asked.
          throw mapped;
        }
        if (mapped.kind === "not_configured") {
          reasons.push({ provider: provider.id, reason: "not configured" });
          continue;
        }

        await record({ ...base, latencyMs, outcome: mapped.kind });
        // Another 4xx is our bug; a second provider would only hide it.
        if (mapped.kind === "client_error") throw mapped;

        reasons.push({
          provider: provider.id,
          reason: `${mapped.kind}: ${mapped.message}`,
        });
        fallbackFrom = provider.id;
        continue;
      }

      const callId = await record({
        ...base,
        latencyMs: deps.now() - started,
        outcome: result.outcome,
        ...(result.inputTokens === undefined
          ? {}
          : { inputTokens: result.inputTokens }),
        ...(result.outputTokens === undefined
          ? {}
          : { outputTokens: result.outputTokens }),
      });
      options.scope?.answers.push({
        task,
        provider: provider.id,
        model,
        ...(fallbackFrom === undefined ? {} : { fallbackFrom }),
        ...(callId === undefined ? {} : { callId }),
      });
      return result.value;
    }

    if (configured === 0) {
      throw new ApiError(
        503,
        "AI_PROVIDER_NOT_CONFIGURED",
        `No provider is configured for "${task}". Author content with your own AI assistant over MCP instead.`,
        { task, reasons },
      );
    }
    if (capped === configured) {
      throw new ApiError(
        429,
        "RATE_LIMITED",
        `Every configured provider for "${task}" has spent today's cap`,
        { task, reasons },
      );
    }
    throw new ApiError(
      503,
      "AI_PROVIDER_UNAVAILABLE",
      `No provider could answer "${task}": ${reasons
        .map(({ provider, reason }) => `${provider} — ${reason}`)
        .join("; ")}`,
      { task, reasons },
    );
  }

  return {
    async text(
      task: AiTask,
      call: TextCall,
      options: CallOptions = {},
    ): Promise<StructuredGeneration> {
      const chain = chainFor(task, deps.registry.text, options);
      return walk(task, chain, options, async (provider, model) => {
        const generated = await provider.generateStructured({
          task,
          model,
          system: call.system,
          user: call.user,
          schema: call.schema,
          promptVersion: options.promptVersion ?? UNVERSIONED_PROMPT,
          ...(call.feedback === undefined ? {} : { feedback: call.feedback }),
        });
        return {
          value: generated,
          outcome:
            generated.stopReason === "refusal"
              ? "refusal"
              : generated.stopReason === "max_tokens"
                ? "max_tokens"
                : "ok",
          inputTokens: generated.usage.inputTokens,
          outputTokens: generated.usage.outputTokens,
        };
      });
    },

    async image(
      prompt: string,
      options: CallOptions = {},
    ): Promise<GeneratedImage> {
      const chain = chainFor("image", deps.registry.image, options);
      return walk("image", chain, options, async (provider, model) => ({
        value: await provider.generate({ prompt, model }),
        outcome: "ok",
        inputTokens: 1,
      }));
    },

    async tts(
      request: { text: string; locale: Locale },
      options: CallOptions = {},
    ): Promise<GeneratedAudio> {
      const chain = chainFor("tts", deps.registry.tts, options, (provider) =>
        provider.supports(request.locale),
      );
      return walk("tts", chain, options, async (provider) => ({
        value: await provider.synthesize(request),
        outcome: "ok",
        // Characters: what TTS meters.
        inputTokens: request.text.length,
      }));
    },

    async moderation(
      text: string,
      options: CallOptions = {},
    ): Promise<ModerationResult> {
      const chain = chainFor("moderation", deps.registry.moderation, options);
      return walk("moderation", chain, options, async (provider) => ({
        value: await provider.moderate(text),
        outcome: "ok",
      }));
    },

    /** Whether any provider in the task's route has a key, caps aside: what `requireProvider` answers 503 on. */
    isTaskConfigured(task: AiTask): boolean {
      const capability = capabilityOf(task);
      const providers: Partial<Record<ProviderId, Candidate>> =
        deps.registry[capability];
      return deps
        .routeFor(task)
        .some((id) => providers[id]?.isConfigured() === true);
    },
  };
}

export function routeFor(
  task: AiTask,
  config: Pick<Env, (typeof ROUTE_ENV)[AiTask]> = env,
): readonly ProviderId[] {
  const override = config[ROUTE_ENV[task]];
  return Array.isArray(override) ? override : DEFAULT_ROUTES[task];
}

/** The router every generator calls; tests build their own with `createRouter` and fake providers. */
export const router: Router = createRouter({
  registry: PROVIDERS,
  routeFor: (task) => routeFor(task),
  record: (record) => recordProviderCall(record),
  remainingToday: async (provider, task) =>
    task === "parentNote"
      ? (await readParentNoteBudget()).remaining
      : (await readProviderBudget(provider, BUCKET_BY_TASK[task])).remaining,
  now: () => performance.now(),
});
