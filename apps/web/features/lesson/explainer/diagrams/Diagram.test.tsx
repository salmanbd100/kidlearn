import type { DiagramSpec, Locale } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { Diagram } from "./Diagram";
import { DIAGRAM_FONT, labelWidth } from "./diagram-props";

function renderDiagram(spec: DiagramSpec, locale: Locale = "en") {
  return render(
    <Providers locale={locale}>
      <Diagram spec={spec} locale={locale} />
    </Providers>,
  ).container;
}

const RAW_COLOUR = /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i;

describe("Diagram", () => {
  beforeEach(() => resetI18nForTests());
  afterEach(() => vi.unstubAllGlobals());

  // The homepage draws lesson pictures on the server, where the browser's `CSS` does not exist.
  it.each<DiagramSpec>([
    {
      kind: "number-line",
      min: 0,
      max: 10,
      step: 1,
      jumps: [{ from: 7, to: 10 }],
    },
    { kind: "fraction-bar", parts: 4, shaded: 1 },
  ])("draws a $kind on the server, its pattern reference intact", (spec) => {
    vi.stubGlobal("CSS", undefined);

    const html = renderToString(
      <Providers locale="en">
        <Diagram spec={spec} locale="en" />
      </Providers>,
    );

    const id = html.match(/url\(#([^)]+)\)/)?.[1];
    expect(html).toContain(`id="${id}"`);
  });

  it("draws a number line's ticks, hops and highlights", () => {
    const container = renderDiagram({
      kind: "number-line",
      min: 0,
      max: 10,
      step: 1,
      jumps: [{ from: 7, to: 10 }],
      highlight: [10],
    });

    expect(
      screen.getByRole("img", {
        name: "Number line from 0 to 10, a hop from 7 to 10, marked 10",
      }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("[data-tick]")).toHaveLength(11);
    expect(container.querySelector('[data-jump="7-10"]')).not.toBeNull();
    expect(container.querySelector('[data-highlight="10"]')).not.toBeNull();
  });

  it("thins labels on a long number line but keeps the ends", () => {
    const container = renderDiagram({
      kind: "number-line",
      min: 0,
      max: 20,
      step: 1,
    });

    const labels = [...container.querySelectorAll("[data-tick] text")].map(
      (text) => text.textContent,
    );
    expect(labels.length).toBeLessThan(21);
    expect(labels).toContain("0");
    expect(labels).toContain("20");
  });

  it("fills a ten frame and draws the second group as a different shape", () => {
    const container = renderDiagram({
      kind: "ten-frame",
      frames: 2,
      filled: 13,
      colourSplit: 10,
    });

    expect(container.querySelectorAll("[data-cell]")).toHaveLength(20);
    expect(container.querySelectorAll("[data-filled]")).toHaveLength(13);
    expect(container.querySelectorAll('[data-group="first"]')).toHaveLength(10);
    expect(container.querySelectorAll('[data-group="second"]')).toHaveLength(3);
  });

  it("shades a fraction bar and the one it is compared with", () => {
    const container = renderDiagram({
      kind: "fraction-bar",
      parts: 4,
      shaded: 3,
      compareWith: { parts: 2, shaded: 1 },
    });

    const [own, other] = container.querySelectorAll("[data-bar]");
    expect(own?.querySelectorAll("[data-shaded]")).toHaveLength(3);
    expect(other?.querySelectorAll("[data-shaded]")).toHaveLength(1);
    expect(own).toHaveTextContent("3/4");
  });

  it("writes every bar's value on the bar", () => {
    const container = renderDiagram({
      kind: "bar-chart",
      bars: [
        { label: { en: "Cats", bn: "বিড়াল" }, value: 3 },
        { label: { en: "Dogs", bn: "কুকুর" }, value: 5 },
      ],
    });

    const bars = container.querySelectorAll("[data-bar]");
    expect(bars).toHaveLength(2);
    expect(bars[1]).toHaveTextContent("5");
    expect(bars[1]).toHaveTextContent("Dogs");
  });

  it("numbers a labelled image's callouts and lists the labels as text", () => {
    const container = renderDiagram({
      kind: "labelled-image",
      image: { kind: "image", url: "https://cdn.kidlearn.test/plant.png" },
      labels: [
        { x: 0.5, y: 0.1, text: { en: "Leaf", bn: "পাতা" } },
        { x: 0.5, y: 0.9, text: { en: "Root", bn: "শিকড়" } },
      ],
    });

    expect(
      screen.getByRole("img", { name: "Picture with labels: Leaf, Root" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("[data-callout]")).toHaveLength(2);
    expect(container.querySelector("ol")).toHaveTextContent("Root");
  });

  it("writes Bangla digits under bn", () => {
    const container = renderDiagram(
      { kind: "number-line", min: 0, max: 5, step: 1 },
      "bn",
    );

    expect(container.querySelector('[data-tick="5"]')).toHaveTextContent("৫");
  });

  const EVERY_KIND: Record<DiagramSpec["kind"], DiagramSpec> = {
    "number-line": { kind: "number-line", min: 0, max: 10, step: 1 },
    "ten-frame": { kind: "ten-frame", frames: 2, filled: 13, colourSplit: 10 },
    "fraction-bar": {
      kind: "fraction-bar",
      parts: 3,
      shaded: 2,
      compareWith: { parts: 6, shaded: 4 },
    },
    "labelled-image": {
      kind: "labelled-image",
      image: { kind: "image", url: "https://cdn.kidlearn.test/plant.png" },
      labels: [{ x: 0.5, y: 0.5, text: { en: "Leaf", bn: "পাতা" } }],
    },
    "bar-chart": {
      kind: "bar-chart",
      bars: [
        { label: { en: "Cats", bn: "বিড়াল" }, value: 3 },
        { label: { en: "Dogs", bn: "কুকুর" }, value: 5 },
      ],
    },
  };

  it.each(Object.values(EVERY_KIND))(
    "gives a $kind an accessible name and colours it only through tokens",
    (spec) => {
      const container = renderDiagram(spec);

      expect(screen.getByRole("img", { name: /\S/ })).toBeInTheDocument();
      for (const element of container.querySelectorAll("*")) {
        for (const attribute of ["fill", "stroke", "style", "class"]) {
          expect(element.getAttribute(attribute) ?? "").not.toMatch(RAW_COLOUR);
        }
      }
    },
  );

  it("never lets two number-line labels overlap, however the line is marked", () => {
    const lines: DiagramSpec[] = [
      { kind: "number-line", min: 0, max: 20, step: 1, highlight: [13] },
      { kind: "number-line", min: 100, max: 120, step: 1, marks: [107, 108] },
      { kind: "number-line", min: 0, max: 100, step: 5 },
    ];
    for (const spec of lines) {
      const container = renderDiagram(spec);
      const marked = new Set(
        spec.kind === "number-line"
          ? [...(spec.marks ?? []), ...(spec.highlight ?? [])]
          : [],
      );
      const labels = [...container.querySelectorAll("[data-tick] text")].map(
        (text) => ({
          value: Number(text.parentElement?.getAttribute("data-tick")),
          x: Number(text.getAttribute("x")),
          width: labelWidth(text.textContent ?? ""),
        }),
      );
      for (const [index, label] of labels.entries()) {
        const next = labels[index + 1];
        if (next === undefined) continue;
        // Two marked neighbours are both the point of the line; only an unmarked label has to give way.
        if (marked.has(label.value) && marked.has(next.value)) continue;
        expect(next.x - label.x).toBeGreaterThanOrEqual(
          (label.width + next.width) / 2,
        );
      }
      container.remove();
    }
  });

  it("keeps a marked value's number even where its neighbours give way", () => {
    const container = renderDiagram({
      kind: "number-line",
      min: 0,
      max: 20,
      step: 1,
      highlight: [13],
    });

    expect(container.querySelector('[data-tick="13"] text')).toHaveTextContent(
      "13",
    );
    expect(container.querySelector('[data-tick="12"] text')).toBeNull();
    expect(container.querySelector('[data-tick="14"] text')).toBeNull();
  });

  it("wraps a long bar label over lines instead of letting it spill", () => {
    const container = renderDiagram({
      kind: "bar-chart",
      bars: Array.from({ length: 6 }, (_, index) => ({
        label: { en: `Red apple ${index}`, bn: `লাল আপেল ${index}` },
        value: index,
      })),
    });

    const lines = container.querySelectorAll('[data-bar-label="0"] tspan');
    expect(lines.length).toBeGreaterThan(1);
    expect([...lines].map((line) => line.textContent).join(" ")).toBe(
      "Red apple 0",
    );
  });

  it("keeps a bar chart's unit clear of the tallest bar's value", () => {
    const container = renderDiagram({
      kind: "bar-chart",
      unit: { en: "children", bn: "শিশু" },
      bars: [
        { label: { en: "Cats", bn: "বিড়াল" }, value: 5 },
        { label: { en: "Dogs", bn: "কুকুর" }, value: 3 },
      ],
    });

    const unitY = Number(
      [...container.querySelectorAll("svg > text")]
        .find((text) => text.textContent === "children")
        ?.getAttribute("y"),
    );
    const tallestValueY = Number(
      container.querySelector('[data-bar="0"] text')?.getAttribute("y"),
    );
    expect(tallestValueY - unitY).toBeGreaterThanOrEqual(DIAGRAM_FONT);
  });
});
