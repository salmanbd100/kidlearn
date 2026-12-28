import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

// FR-AI-16: no AI-written text reaches a child. The weekly AI note is the only AI text the web app renders, and only
// the parent's report screen may read it.

const WEB_ROOT = join(import.meta.dirname, "..", "..");
const SCANNED = ["app", "features", "shared"];
const ALLOWED = [`features${sep}reports${sep}`, `app${sep}(parent)${sep}`];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

describe("the AI parent note's boundary", () => {
  it("is read only by the parent's report screen", () => {
    const readers = SCANNED.flatMap((top) => sourceFiles(join(WEB_ROOT, top)))
      .filter((path) => readFileSync(path, "utf8").includes("aiNote"))
      .map((path) => relative(WEB_ROOT, path));

    expect(readers.length).toBeGreaterThan(0);
    expect(
      readers.filter(
        (path) => !ALLOWED.some((prefix) => path.startsWith(prefix)),
      ),
    ).toEqual([]);
  });
});
