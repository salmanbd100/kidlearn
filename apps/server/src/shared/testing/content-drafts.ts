import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  LessonDraft,
  StoryDraft,
} from "../../scripts/content/draft-schema.js";

/** The `create-content` skill's own examples, so the suites fail if what the skill teaches stops loading. */
function readExample(name: "lesson" | "story"): unknown {
  const url = new URL(
    `../../../../../.claude/skills/create-content/examples/${name}.json`,
    import.meta.url,
  );
  return JSON.parse(readFileSync(fileURLToPath(url), "utf8"));
}

// Casts: the draft schema's own test proves both examples parse to these shapes.
export const exampleLesson = () => readExample("lesson") as LessonDraft;
export const exampleStory = () => readExample("story") as StoryDraft;

/** A file on disk, as the script is given one. */
export function writeDraft(draft: unknown): string {
  const folder = mkdtempSync(join(tmpdir(), "kidlearn-draft-"));
  const file = join(folder, "draft.json");
  writeFileSync(file, JSON.stringify(draft));
  return file;
}
