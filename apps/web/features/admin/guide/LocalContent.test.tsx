import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LocalContent } from "./LocalContent";

const REPO_ROOT = join(process.cwd(), "../..");
const SCRIPTS_DIR = join(REPO_ROOT, "apps/server/src/scripts/content");

function readContentCommands(): string[] {
  const { scripts } = JSON.parse(
    readFileSync(join(REPO_ROOT, "package.json"), "utf8"),
  );
  return Object.keys(scripts).filter((name) => name.startsWith("content:"));
}

function readContentFlags(): string[] {
  const source = readdirSync(SCRIPTS_DIR)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .map((name) => readFileSync(join(SCRIPTS_DIR, name), "utf8"))
    .join("\n");
  return [
    ...new Set([...source.matchAll(/"(--[a-z][a-z-]*)"/g)].map((m) => m[1])),
  ];
}

function readGuide(): string {
  return render(<LocalContent />).container.textContent ?? "";
}

// A failure here means the content process changed: update the steps in `LocalContent.tsx`, not only the table.
describe("LocalContent", () => {
  it("names every content command and option, so the guide cannot fall behind", () => {
    const expected = [...readContentCommands(), ...readContentFlags()];
    expect(expected).toEqual(
      expect.arrayContaining(["content:load", "content:push", "--apply"]),
    );

    const guide = readGuide();
    expect(expected.filter((name) => !guide.includes(name))).toEqual([]);
  });

  it("names no content command that is gone", () => {
    const named = readGuide().match(/content:[a-z-]+/g) ?? [];

    expect(readContentCommands()).toEqual(
      expect.arrayContaining([...new Set(named)]),
    );
  });
});
