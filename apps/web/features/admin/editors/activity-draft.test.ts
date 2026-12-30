import {
  safeParseActivityDefinition,
  validDragDrop,
  validDragDropTextOnly,
  validMatch,
  validPuzzle,
  validPuzzlePrePlaced,
  validTrace,
} from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import {
  compileActivity,
  draftFromActivity,
  emptyActivityDraft,
  puzzleSlots,
} from "./activity-draft";

describe("compileActivity", () => {
  it.each([
    ["drag_drop", validDragDrop],
    ["drag_drop without pictures or narration", validDragDropTextOnly],
    ["trace", validTrace],
    ["match", validMatch],
    ["puzzle", validPuzzle],
  ] as const)(
    "round-trips a stored %s without losing anything",
    (_name, definition) => {
      const parsed = safeParseActivityDefinition(
        compileActivity(draftFromActivity(definition)),
      );

      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data).toEqual(definition);
    },
  );

  it("saves a drop zone without a picture (spec 43 D5)", () => {
    const compiled = compileActivity(emptyActivityDraft("drag_drop")) as {
      targets: Array<Record<string, unknown>>;
    };

    expect(compiled.targets[0]).not.toHaveProperty("image");
  });

  it("leaves an optional item picture out entirely when none is chosen", () => {
    const compiled = compileActivity(emptyActivityDraft("drag_drop")) as {
      items: Array<Record<string, unknown>>;
    };

    expect(compiled.items[0]).not.toHaveProperty("image");
  });

  it("generates one slot per grid cell", () => {
    // The author picks rows and columns; the slots are arithmetic, and the schema
    // cross-validates them against the grid.
    expect(puzzleSlots(2, 3)).toEqual([
      { index: 0, row: 0, col: 0 },
      { index: 1, row: 0, col: 1 },
      { index: 2, row: 0, col: 2 },
      { index: 3, row: 1, col: 0 },
      { index: 4, row: 1, col: 1 },
      { index: 5, row: 1, col: 2 },
    ]);
  });

  it("drops a stored prePlaced on save, and the payload still validates", () => {
    const parsed = safeParseActivityDefinition(
      compileActivity(draftFromActivity(validPuzzlePrePlaced)),
    );

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).not.toHaveProperty("prePlaced");
  });

  it("builds drag-drop mappings from the per-item choices", () => {
    const draft = emptyActivityDraft("drag_drop");
    draft.mapping = { 0: 1 };

    const compiled = compileActivity(draft) as {
      correctMappings: Array<{ itemId: string; targetId: string }>;
    };

    expect(compiled.correctMappings).toEqual([
      { itemId: draft.items[0].id, targetId: draft.targets[1].id },
    ]);
  });

  it("leaves audio off a drop zone when a match with voiced labels becomes a sort", () => {
    const draft = draftFromActivity(validMatch);
    draft.targets[0].audio = { en: "https://a/en.mp3", bn: "https://a/bn.mp3" };

    const compiled = compileActivity({ ...draft, type: "drag_drop" }) as {
      targets: Array<Record<string, unknown>>;
    };

    expect(compiled.targets[0]).not.toHaveProperty("audio");
  });
});
