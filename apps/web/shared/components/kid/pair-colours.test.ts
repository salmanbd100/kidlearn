import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PAIR_COLOUR_COUNT } from "./pair-colours";

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
const hues = [...css.matchAll(/--color-pair-\d: var\(--color-(\w+)\)/g)].map(
  (match) => match[1],
);

describe("matched-pair palette", () => {
  it("gives every pair its own hue", () => {
    expect(new Set(hues).size).toBe(PAIR_COLOUR_COUNT);
  });

  it("never uses coral, the kid theme's error colour", () => {
    expect(hues).not.toContain("coral");
  });
});
