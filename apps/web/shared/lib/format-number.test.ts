import { describe, expect, it } from "vitest";
import { formatNumber } from "./format-number";

describe("formatNumber", () => {
  it("writes digits the way the locale does", () => {
    expect(formatNumber(17, "bn")).toBe("১৭");
    expect(formatNumber(17, "en")).toBe("17");
  });
});
