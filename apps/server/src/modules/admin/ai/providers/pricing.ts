import type { ProviderId } from "./types.js";

// List prices, never the bill: free-tier calls cost $0, but what they *would* cost says which task to move if a free
// tier goes away (spec 45 D7). Keyed `<provider>:<model id>`; a model missing here records a null cost and a warning.

export type ModelPrice =
  | {
      kind: "tokens";
      inputUsdPerMTok: number;
      outputUsdPerMTok: number;
      readOn: string;
    }
  | { kind: "image"; usdPerImage: number; readOn: string }
  | { kind: "characters"; usdPerMChars: number; readOn: string };

export const MODEL_PRICES: Record<string, ModelPrice> = {
  // Anthropic first-party list prices as published 2026-11-03. Gemini, Cloud TTS and OpenAI prices are still to be
  // copied in from their pricing pages (spec 45 Requirement 0); until then their calls record a null cost.
  "anthropic:claude-sonnet-5-5": {
    kind: "tokens",
    inputUsdPerMTok: 2,
    outputUsdPerMTok: 10,
    readOn: "2026-11-03",
  },
  "anthropic:claude-haiku-5-5": {
    kind: "tokens",
    inputUsdPerMTok: 0.1,
    outputUsdPerMTok: 0.5,
    readOn: "2026-11-03",
  },
  "anthropic:claude-opus-5-5": {
    kind: "tokens",
    inputUsdPerMTok: 4,
    outputUsdPerMTok: 20,
    readOn: "2026-11-03",
  },
};

export interface MeteredUsage {
  /** Tokens for text; characters for TTS; images for image calls. */
  inputTokens?: number;
  outputTokens?: number;
}

/** USD, or `undefined` when the model is not in the table. */
export function estimateCostUsd(
  provider: ProviderId,
  model: string,
  usage: MeteredUsage,
): number | undefined {
  const price = MODEL_PRICES[`${provider}:${model}`];
  if (price === undefined) return undefined;

  switch (price.kind) {
    case "tokens":
      return (
        ((usage.inputTokens ?? 0) * price.inputUsdPerMTok +
          (usage.outputTokens ?? 0) * price.outputUsdPerMTok) /
        1_000_000
      );
    case "image":
      return (usage.inputTokens ?? 0) * price.usdPerImage;
    case "characters":
      return ((usage.inputTokens ?? 0) * price.usdPerMChars) / 1_000_000;
  }
}
