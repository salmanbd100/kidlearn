import { describe, expect, it } from "vitest";
import { estimateCostUsd } from "./pricing.js";

describe("estimateCostUsd", () => {
  it("prices tokens per million, input and output separately", () => {
    // Sonnet 5.5: $2 in, $10 out per MTok.
    expect(
      estimateCostUsd("anthropic", "claude-sonnet-5-5", {
        inputTokens: 1_000_000,
        outputTokens: 100_000,
      }),
    ).toBeCloseTo(3);
  });

  it("returns undefined for a model missing from the table, so the ledger records a null rather than $0", () => {
    expect(
      estimateCostUsd("gemini", "gemini-unknown", { inputTokens: 10 }),
    ).toBeUndefined();
  });
});
