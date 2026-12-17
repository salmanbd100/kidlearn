import type { AIProvider } from "@kidlearn/db";
import type { Locale } from "@kidlearn/types";
import type { ZodTypeAny } from "zod";
import type { StructuredGeneration } from "../types.js";

export type ProviderId = AIProvider;
export type TextProviderId = Exclude<ProviderId, "google_tts">;

export const AI_TASKS = [
  "lesson",
  "explainer",
  "story",
  "quiz",
  "hints",
  "image",
  "tts",
  "review",
  "moderation",
  "parentNote",
] as const;
export type AiTask = (typeof AI_TASKS)[number];

/** Until file 46 versions the prompts. */
export const UNVERSIONED_PROMPT = "unversioned";

export interface TextRequest {
  task: AiTask;
  model: string;
  system: string;
  user: string;
  /** Adapters convert it through schema-adapters.ts. */
  schema: ZodTypeAny;
  promptVersion: string;
  /** Retry feedback from `buildRetryFeedback`, sent as a second user message. */
  feedback?: string;
}

export interface TextProvider {
  readonly id: TextProviderId;
  isConfigured(): boolean;
  defaultModel(): string;
  generateStructured(request: TextRequest): Promise<StructuredGeneration>;
}

export interface GeneratedImage {
  bytes: Buffer;
  mimeType: string;
}

export interface ImageProvider {
  readonly id: ProviderId;
  isConfigured(): boolean;
  defaultModel(): string;
  /** Throws `ContentRefusedError` when the provider declines the prompt. */
  generate(request: { prompt: string; model: string }): Promise<GeneratedImage>;
}

export interface GeneratedAudio {
  audio: Buffer;
  mimeType: string;
}

export interface TtsProvider {
  readonly id: ProviderId;
  isConfigured(): boolean;
  defaultModel(): string;
  supports(locale: Locale): boolean;
  synthesize(request: {
    text: string;
    locale: Locale;
  }): Promise<GeneratedAudio>;
}

export interface ModerationResult {
  flagged: boolean;
  categories: string[];
}

export interface ModerationProvider {
  readonly id: ProviderId;
  isConfigured(): boolean;
  defaultModel(): string;
  moderate(text: string): Promise<ModerationResult>;
}

export const PROVIDER_ERROR_KINDS = [
  "rate_limited",
  "server_error",
  "timeout",
  "client_error",
  "not_configured",
] as const;
export type ProviderErrorKind = (typeof PROVIDER_ERROR_KINDS)[number];

/** A provider that did not answer. A safety refusal is not one of these: it is an answer (`stopReason: "refusal"`). */
export class ProviderError extends Error {
  constructor(
    public readonly kind: ProviderErrorKind,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "ProviderError";
  }
}

/**
 * An image or audio provider declined the content. Text refusals return `stopReason: "refusal"` instead; media calls
 * have no stop reason to carry one, so this error does, and the router never falls back past it (FR-AI-11).
 */
export class ContentRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentRefusedError";
  }
}
