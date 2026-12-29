import { describe, expect, it } from "vitest";
import { mergeShownOrder } from "./curriculum-filter";

describe("mergeShownOrder", () => {
  it("moves only the shown rows and names every sibling", () => {
    expect(
      mergeShownOrder(["a", "hidden-1", "b", "hidden-2", "c"], ["c", "a", "b"]),
    ).toEqual(["c", "hidden-1", "a", "hidden-2", "b"]);
  });

  it("is the shown order when nothing is hidden", () => {
    expect(mergeShownOrder(["a", "b"], ["b", "a"])).toEqual(["b", "a"]);
  });
});
