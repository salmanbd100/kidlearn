import { LESSON_STEPS } from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { stepAssetFallback } from "./asset-fallback";

const NONE = { introAudioUrl: false };

describe("stepAssetFallback", () => {
  it("reports the intro's narration", () => {
    expect(stepAssetFallback("intro", { introAudioUrl: true })).toBe(true);
    expect(stepAssetFallback("intro", NONE)).toBe(false);
  });

  it("does not repeat one missing asset across all five steps", () => {
    const flagged = LESSON_STEPS.filter(
      (step) => stepAssetFallback(step, { introAudioUrl: true }) === true,
    );

    // One missing Bangla clip is one gap; reporting it five times would blame four unaffected steps.
    expect(flagged).toEqual(["intro"]);
  });

  it.each(["explain", "activity", "quiz", "reward"] as const)(
    "says nothing at all for %s rather than saying 'no fallback'",
    (step) => {
      // Those steps carry their own localized payloads, so there is no server-resolved url to have
      // fallen back from.
      expect(stepAssetFallback(step, { introAudioUrl: true })).toBeUndefined();
    },
  );
});
