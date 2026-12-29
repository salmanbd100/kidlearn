import { describe, expect, it } from "vitest";
import { subjectGradientStyle } from "./subject-gradient";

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
