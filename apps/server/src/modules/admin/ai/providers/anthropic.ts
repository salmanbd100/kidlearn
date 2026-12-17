import type Anthropic from "@anthropic-ai/sdk";
import { env } from "../../../../config/env.js";
import type { StructuredGeneration } from "../types.js";
import { PROVIDER_TIMEOUT_MS } from "./google-genai-client.js";
import { toAnthropicSchema } from "./schema-adapters.js";
import { ProviderError, type TextProvider } from "./types.js";

// Same runaway guard as Gemini's: a generation that has not finished by here has gone wrong.
const MAX_OUTPUT_TOKENS = 16000;

// Thinking cannot be switched off on current Sonnet models and is billed as output, so the lowest effort keeps a
// structured-output call cheap; the schema, not the reasoning, carries the constraints.
const EFFORT = "low";

let clientPromise: Promise<Anthropic> | undefined;

function getClient(): Promise<Anthropic> {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (apiKey === undefined) {
    return Promise.reject(
      new ProviderError("not_configured", "ANTHROPIC_API_KEY is not set"),
    );
  }
  // Lazy, like @google/genai: an unconfigured provider costs nothing at boot (spec 45 D8).
  clientPromise ??= import("@anthropic-ai/sdk")
    .then(
      ({ default: AnthropicClient }) =>
        new AnthropicClient({
          apiKey,
          timeout: PROVIDER_TIMEOUT_MS,
          // The router is the retry policy: a 429 moves to the next provider, and every request is one ledger row.
          maxRetries: 0,
        }),
    )
    .catch((error: unknown) => {
      clientPromise = undefined;
      throw error;
    });
  return clientPromise;
}

export const anthropicTextProvider: TextProvider = {
  id: "anthropic",
  isConfigured: () => env.ANTHROPIC_API_KEY !== undefined,
  defaultModel: () => env.ANTHROPIC_TEXT_MODEL,
  async generateStructured(request): Promise<StructuredGeneration> {
    const client = await getClient();
    // JSON output format rather than a forced tool: current Sonnet and Opus models answer a forced `tool_choice` with 400.
    const response = await client.messages.create({
      model: request.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system: request.system,
      // Retry feedback is a second user message, not a replayed model turn (see providers/gemini.ts).
      messages:
        request.feedback === undefined
          ? [{ role: "user", content: request.user }]
          : [
              { role: "user", content: request.user },
              { role: "user", content: request.feedback },
            ],
      output_config: {
        effort: EFFORT,
        format: {
          type: "json_schema",
          schema: toAnthropicSchema(request.schema),
        },
      },
    });

    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("");

    return {
      raw: parseJson(text),
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
      ...mapStopReason(response),
    };
  },
};

function mapStopReason(
  response: Anthropic.Message,
): Pick<StructuredGeneration, "stopReason" | "refusal"> {
  switch (response.stop_reason) {
    case "end_turn":
    case "stop_sequence":
      return { stopReason: "stop" };
    case "max_tokens":
    case "model_context_window_exceeded":
      return { stopReason: "max_tokens" };
    case "refusal": {
      const details = response.stop_details;
      const reason = [details?.category, details?.explanation]
        .filter(
          (part): part is string => typeof part === "string" && part !== "",
        )
        .join(": ");
      return {
        stopReason: "refusal",
        refusal: `stop_reason: refusal${reason === "" ? "" : ` (${reason})`}`,
      };
    }
    default:
      return { stopReason: null };
  }
}

// Malformed JSON is a schema failure, not a throw, so it is retried — as on Gemini.
function parseJson(text: string): unknown {
  if (text === "") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
