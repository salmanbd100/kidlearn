import { describe, expect, it } from "vitest";
import { subjectGradientStyle, subjectTileStyle } from "./subject-gradient";

describe("subjectGradientStyle", () => {
  it("gives no style rather than `linear-gradient(undefined, …)` when there are no colours", () => {
    expect(subjectGradientStyle({})).toBeUndefined();
  });

  it("uses one colour twice rather than dropping a half-filled palette", () => {
    expect(subjectGradientStyle({ primary: "#0277BD" })).toEqual({
      backgroundImage: "linear-gradient(160deg, #0277BD, #0277BD)",
    });
  });
});

describe("subjectTileStyle", () => {
  it("leaves the tile its plain surface when the subject has no colour", () => {
    expect(subjectTileStyle({})).toBeUndefined();
  });

  it("mixes the subject's colour into white", () => {
    expect(subjectTileStyle({ primary: "#0277BD" })).toEqual({
      "--subject-tile": "color-mix(in oklab, #0277BD 28%, white)",
    });
  });
});
