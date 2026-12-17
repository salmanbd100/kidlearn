import { describe, expect, it } from "vitest";
import { ExplainerSchema } from "../lesson/explainer.js";
import {
  explainerWithNestedMedia,
  explainerWithNestedMediaUrls,
} from "./explainer.js";

describe("explainerWithNestedMedia", () => {
  it("is a deck the write path accepts", () => {
    expect(ExplainerSchema.safeParse(explainerWithNestedMedia).success).toBe(
      true,
    );
  });

  // The server's publish-guard suites assert on these by name, so a URL missing from the map is a case they never test.
  it("names every URL the deck holds", () => {
    const urls = [
      ...JSON.stringify(explainerWithNestedMedia).matchAll(/"url":"([^"]+)"/g),
    ].map((match) => match[1]);

    expect(urls.sort()).toEqual(
      Object.values(explainerWithNestedMediaUrls).sort(),
    );
  });
});
