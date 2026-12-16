import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import type { DiagramSpec, Locale } from "@kidlearn/types";
import { beforeEach, describe, expect, it } from "vitest";
import { getI18n, resetI18nForTests } from "@/shared/lib/i18n";
import { describeDiagram, formatDiagramNumber } from "./describe-diagram";

function describeIn(spec: DiagramSpec, locale: Locale = "en") {
  const i18n = getI18n(locale);
  return describeDiagram(
    spec,
    locale,
    i18n.getFixedT(locale, LESSON_NAMESPACE),
  );
}

describe("formatDiagramNumber", () => {
  it("writes Bangla digits under bn and Latin digits under en", () => {
    expect(formatDiagramNumber(17, "bn")).toBe("১৭");
    expect(formatDiagramNumber(17, "en")).toBe("17");
  });
});

describe("describeDiagram", () => {
  beforeEach(() => resetI18nForTests());

  it("prefers the author's caption", () => {
    expect(
      describeIn({
        kind: "ten-frame",
        frames: 1,
        filled: 4,
        caption: { en: "Four fish", bn: "চারটি মাছ" },
      }),
    ).toBe("Four fish");
  });

  it("names a number line's range, hops and marks", () => {
    expect(
      describeIn({
        kind: "number-line",
        min: 0,
        max: 10,
        step: 1,
        jumps: [{ from: 2, to: 5 }],
        marks: [5],
        highlight: [5, 8],
      }),
    ).toBe("Number line from 0 to 10, a hop from 2 to 5, marked 5, 8");
  });

  it("counts a ten frame's filled spaces across every frame", () => {
    expect(describeIn({ kind: "ten-frame", frames: 2, filled: 13 })).toBe(
      "Ten frame with 13 of 20 spaces filled",
    );
  });

  it("describes a fraction bar and the bar it is compared with", () => {
    expect(
      describeIn({
        kind: "fraction-bar",
        parts: 4,
        shaded: 1,
        compareWith: { parts: 2, shaded: 1 },
      }),
    ).toBe("1 of 4 equal parts shaded, compared with 1 of 2");
  });

  it("lists a labelled image's labels", () => {
    expect(
      describeIn({
        kind: "labelled-image",
        image: { kind: "image", url: "https://cdn.kidlearn.test/plant.png" },
        labels: [
          { x: 0.5, y: 0.1, text: { en: "Leaf", bn: "পাতা" } },
          { x: 0.5, y: 0.9, text: { en: "Root", bn: "শিকড়" } },
        ],
      }),
    ).toBe("Picture with labels: Leaf, Root");
  });

  it("reads each bar's value with its unit", () => {
    expect(
      describeIn({
        kind: "bar-chart",
        bars: [
          { label: { en: "Cats", bn: "বিড়াল" }, value: 3 },
          { label: { en: "Dogs", bn: "কুকুর" }, value: 5 },
        ],
        unit: { en: "pets", bn: "পোষা প্রাণী" },
      }),
    ).toBe("Bar chart: Cats, 3 pets; Dogs, 5 pets");
  });

  it("writes Bangla digits into the bn description", () => {
    expect(
      describeIn({ kind: "ten-frame", frames: 1, filled: 7 }, "bn"),
    ).toContain("৭");
  });
});
