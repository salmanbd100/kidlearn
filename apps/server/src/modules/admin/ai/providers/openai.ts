import type OpenAI from "openai";
import { env } from "../../../../config/env.js";
import type { StructuredGeneration } from "../types.js";
import { PROVIDER_TIMEOUT_MS } from "./google-genai-client.js";
import { stripOpenAiNulls, toOpenAiSchema } from "./schema-adapters.js";
import {
  ContentRefusedError,
  type ImageProvider,
  type ModerationProvider,
  ProviderError,
  type TextProvider,
  type TtsProvider,
} from "./types.js";

// Same runaway guard as Gemini's and Anthropic's.
const MAX_OUTPUT_TOKENS = 16000;

// The codes OpenAI's image endpoint answers a declined prompt with; anything else is an ordinary 400.
const IMAGE_POLICY_CODES = new Set([
  "moderation_blocked",
  "content_policy_violation",
]);

let clientPromise: Promise<OpenAI> | undefined;

function getClient(): Promise<OpenAI> {
  const apiKey = env.OPENAI_API_KEY;
  if (apiKey === undefined) {
    return Promise.reject(
      new ProviderError("not_configured", "OPENAI_API_KEY is not set"),
    );
  }
  // Lazy (spec 45 D8), and no SDK retries: the router decides what happens after a 429 (see providers/anthropic.ts).
  clientPromise ??= import("openai")
    .then(
      ({ default: OpenAIClient }) =>
        new OpenAIClient({
          apiKey,
          timeout: PROVIDER_TIMEOUT_MS,
          maxRetries: 0,
        }),
    )
    .catch((error: unknown) => {
      clientPromise = undefined;
      throw error;
    });
  return clientPromise;
}

const isConfigured = () => env.OPENAI_API_KEY !== undefined;

export const openAiTextProvider: TextProvider = {
  id: "openai",
  isConfigured,
  defaultModel: () => env.OPENAI_TEXT_MODEL,
  async generateStructured(request): Promise<StructuredGeneration> {
    const client = await getClient();
    const completion = await client.chat.completions.create({
      model: request.model,
      max_completion_tokens: MAX_OUTPUT_TOKENS,
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.user },
        ...(request.feedback === undefined
          ? []
          : [{ role: "user" as const, content: request.feedback }]),
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: request.task,
          strict: true,
          schema: toOpenAiSchema(request.schema),
        },
      },
    });

    const choice = completion.choices[0];
    const usage = {
      inputTokens: completion.usage?.prompt_tokens ?? 0,
      outputTokens: completion.usage?.completion_tokens ?? 0,
    };

    if (choice?.message.refusal) {
      return {
        raw: null,
        usage,
        stopReason: "refusal",
        refusal: `refusal: ${choice.message.refusal}`,
      };
    }

    const parsed = parseJson(choice?.message.content ?? "");
    return {
      // Strict mode made optional fields nullable; Zod expects them absent.
      raw: parsed === null ? null : stripOpenAiNulls(parsed, request.schema),
      usage,
      ...mapFinishReason(choice?.finish_reason),
    };
  },
};

function mapFinishReason(
  reason: string | null | undefined,
): Pick<StructuredGeneration, "stopReason" | "refusal"> {
  switch (reason) {
    case "stop":
      return { stopReason: "stop" };
    case "length":
      return { stopReason: "max_tokens" };
    case "content_filter":
      return {
        stopReason: "refusal",
        refusal: "finish_reason: content_filter",
      };
    default:
      return { stopReason: null };
  }
}

function parseJson(text: string): unknown {
  if (text === "") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const openAiImageProvider: ImageProvider = {
  id: "openai",
  isConfigured,
  defaultModel: () => env.OPENAI_IMAGE_MODEL,
  async generate({ prompt, model }) {
    const client = await getClient();
    let result: OpenAI.ImagesResponse;
    try {
      result = await client.images.generate({ model, prompt, n: 1 });
    } catch (error) {
      if (isImagePolicyRejection(error)) {
        throw new ContentRefusedError(
          `OpenAI declined the image prompt: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      throw error;
    }

    const image = result.data?.[0]?.b64_json;
    if (image === undefined || image === "") {
      throw new ProviderError("server_error", "OpenAI returned no image");
    }
    return {
      bytes: Buffer.from(image, "base64"),
      mimeType: `image/${result.output_format ?? "png"}`,
    };
  },
};

function isImagePolicyRejection(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  return typeof error.code === "string" && IMAGE_POLICY_CODES.has(error.code);
}

export const openAiTtsProvider: TtsProvider = {
  id: "openai",
  isConfigured,
  defaultModel: () => env.OPENAI_TTS_MODEL,
  // English-centred voices: a Bangla clip in one would be worse than none, so Bangla has no fallback (spec 45 D10).
  supports: (locale) => locale === "en",
  async synthesize({ text }) {
    const client = await getClient();
    const speech = await client.audio.speech.create({
      model: env.OPENAI_TTS_MODEL,
      voice: env.OPENAI_TTS_VOICE_EN,
      input: text,
      // Same format as Cloud TTS, so a clip plays the same whichever provider wrote it.
      response_format: "mp3",
    });
    return {
      audio: Buffer.from(await speech.arrayBuffer()),
      mimeType: "audio/mpeg",
    };
  },
};

export const openAiModerationProvider: ModerationProvider = {
  id: "openai",
  isConfigured,
  defaultModel: () => env.OPENAI_MODERATION_MODEL,
  async moderate(text) {
    const client = await getClient();
    const moderation = await client.moderations.create({
      model: env.OPENAI_MODERATION_MODEL,
      input: text,
    });
    const result = moderation.results[0];
    if (result === undefined) {
      throw new ProviderError(
        "server_error",
        "OpenAI returned no moderation result",
      );
    }
    return {
      flagged: result.flagged,
      categories: Object.entries(result.categories)
        .filter(([, isFlagged]) => isFlagged === true)
        .map(([category]) => category),
    };
  },
};
