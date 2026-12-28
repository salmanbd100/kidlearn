import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** FR-AI-07: the judge advises. No path that approves, blocks or publishes may read what it wrote. */
describe("the AI review report is advisory", () => {
  it.each([
    "./blockers.ts",
    "./decide.ts",
    "./attach.ts",
    "../../../content/content-status.service.ts",
  ])("%s does not read it", (path) => {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    expect(source).not.toMatch(
      /reviewReport|summariseReview|review\/judge|\.\/judge/i,
    );
  });
});
