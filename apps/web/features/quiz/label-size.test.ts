import { describe, expect, it } from "vitest";
import { labelSizeOf } from "./label-size";

describe("labelSizeOf", () => {
  it("sizes a set by its longest label, so a short word never stands out", () => {
    expect(labelSizeOf(["Red", "Yellow", "Green"])).toBe("word");
    expect(labelSizeOf(["Red", "Rectangle"])).toBe("long");
  });

  it("draws letters and numbers largest", () => {
    expect(labelSizeOf(["A", "B", "38"])).toBe("short");
  });

  it("keeps words under an emoji small enough to share the card", () => {
    expect(labelSizeOf(["🐱 Cat", "🐶 Dog"])).toBe("long");
  });
});
