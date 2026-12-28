import { describe, expect, it } from "vitest";
import { hasCurrentConsent } from "./parent.js";

describe("hasCurrentConsent", () => {
  it("asks a parent who accepted the pre-Class 1–5 text to consent again", () => {
    expect(
      hasCurrentConsent({
        consentGivenAt: new Date("2026-07-01T00:00:00.000Z"),
        consentVersion: "2026-06-v1",
      }),
    ).toBe(false);
  });
});
