import { describe, expect, it } from "vitest";
import {
  type BarChartSpec,
  DIAGRAM_KINDS,
  type DiagramSpec,
  DiagramSpecSchema,
} from "./diagram.js";

const image = {
  kind: "image" as const,
  url: "https://cdn.kidlearn.test/images/plant.png",
  alt: { en: "A plant", bn: "একটি গাছ" },
};
const label = (en: string) => ({ en, bn: en });

const valid: Record<DiagramSpec["kind"], DiagramSpec> = {
  "number-line": {
    kind: "number-line",
    min: 0,
    max: 20,
    step: 1,
    jumps: [{ from: 3, to: 7 }],
  },
  "ten-frame": { kind: "ten-frame", frames: 2, filled: 13, colourSplit: 10 },
  "fraction-bar": {
    kind: "fraction-bar",
    parts: 4,
    shaded: 1,
    compareWith: { parts: 2, shaded: 1 },
  },
  "labelled-image": {
    kind: "labelled-image",
    image,
    labels: [{ x: 0.5, y: 0.1, text: label("Leaf") }],
  },
  "bar-chart": {
    kind: "bar-chart",
    bars: [
      { label: label("Cats"), value: 3 },
      { label: label("Dogs"), value: 5 },
    ],
    max: 10,
  },
};

function issues(spec: unknown): string[] {
  const result = DiagramSpecSchema.safeParse(spec);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
}

describe("DiagramSpecSchema", () => {
  it.each(DIAGRAM_KINDS)("accepts a valid %s", (kind) => {
    expect(issues(valid[kind])).toEqual([]);
  });

  it("rejects an unknown kind", () => {
    expect(DiagramSpecSchema.safeParse({ kind: "pie" }).success).toBe(false);
  });

  it("rejects SVG smuggled in as an extra key", () => {
    expect(
      DiagramSpecSchema.safeParse({
        ...valid["fraction-bar"],
        svg: "<script/>",
      }).success,
    ).toBe(false);
  });

  describe("number-line", () => {
    const line = valid["number-line"];

    it("accepts a span of exactly 100 at 20 ticks", () => {
      expect(
        issues({ ...line, min: 0, max: 100, step: 5, jumps: undefined }),
      ).toEqual([]);
    });

    it("rejects a span over 100", () => {
      expect(
        issues({ ...line, max: 101, step: 101, jumps: undefined }),
      ).toContain("max");
    });

    it("rejects more than 21 ticks", () => {
      expect(issues({ ...line, max: 21, step: 1 })).toContain("step");
    });

    it("rejects max at or below min", () => {
      expect(issues({ ...line, max: 0, jumps: undefined })).toContain("max");
    });

    it("rejects a jump that leaves the line", () => {
      expect(issues({ ...line, jumps: [{ from: 3, to: 25 }] })).toContain(
        "jumps.0.to",
      );
    });

    it("rejects a mark or highlight that falls between ticks", () => {
      const fives = { ...line, max: 10, step: 5, jumps: undefined };
      expect(issues({ ...fives, highlight: [3] })).toContain("highlight.0");
      expect(issues({ ...fives, marks: [7] })).toContain("marks.0");
      expect(issues({ ...fives, highlight: [5], marks: [10] })).toEqual([]);
    });

    it("rejects more than six jumps", () => {
      const jumps = Array.from({ length: 7 }, (_, index) => ({
        from: index,
        to: index + 1,
      }));
      expect(issues({ ...line, jumps })).toContain("jumps");
    });
  });

  describe("ten-frame", () => {
    it("accepts a full single frame", () => {
      expect(issues({ kind: "ten-frame", frames: 1, filled: 10 })).toEqual([]);
    });

    it("rejects more counters than the frames hold", () => {
      expect(issues({ kind: "ten-frame", frames: 1, filled: 11 })).toContain(
        "filled",
      );
    });

    it("rejects three frames", () => {
      expect(issues({ kind: "ten-frame", frames: 3, filled: 1 })).toContain(
        "frames",
      );
    });
  });

  describe("fraction-bar", () => {
    it("rejects one part and thirteen parts", () => {
      expect(issues({ kind: "fraction-bar", parts: 1, shaded: 0 })).toContain(
        "parts",
      );
      expect(issues({ kind: "fraction-bar", parts: 13, shaded: 0 })).toContain(
        "parts",
      );
    });

    it("rejects more shaded than parts, on either bar", () => {
      expect(issues({ kind: "fraction-bar", parts: 3, shaded: 4 })).toContain(
        "shaded",
      );
      expect(
        issues({
          kind: "fraction-bar",
          parts: 3,
          shaded: 1,
          compareWith: { parts: 2, shaded: 3 },
        }),
      ).toContain("compareWith.shaded");
    });
  });

  describe("labelled-image", () => {
    it("rejects a label outside the image", () => {
      expect(
        issues({
          ...valid["labelled-image"],
          labels: [{ x: 1.2, y: 0, text: label("Leaf") }],
        }),
      ).toContain("labels.0.x");
    });

    it("rejects zero and seven labels", () => {
      expect(issues({ ...valid["labelled-image"], labels: [] })).toContain(
        "labels",
      );
      const seven = Array.from({ length: 7 }, () => ({
        x: 0,
        y: 0,
        text: label("Leaf"),
      }));
      expect(issues({ ...valid["labelled-image"], labels: seven })).toContain(
        "labels",
      );
    });
  });

  describe("bar-chart", () => {
    const chart = valid["bar-chart"] as BarChartSpec; // the record is keyed by kind, so this entry is the bar chart

    it("rejects one bar", () => {
      expect(
        issues({ ...chart, bars: [{ label: label("Cats"), value: 1 }] }),
      ).toContain("bars");
    });

    it("rejects a value above max", () => {
      expect(issues({ ...chart, max: 4 })).toContain("bars.1.value");
    });

    it("rejects a value above 1000", () => {
      expect(
        issues({
          ...chart,
          max: undefined,
          bars: [chart.bars[0], { label: label("Ants"), value: 1001 }],
        }),
      ).toContain("bars.1.value");
    });
  });
});
