import type { DiagramSpec, Locale } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { Diagram } from "./Diagram";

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

  it("colours only through semantic token classes", () => {
    const container = renderDiagram({
      kind: "fraction-bar",
      parts: 3,
      shaded: 2,
    });

    for (const element of container.querySelectorAll("svg *")) {
      expect(element.getAttribute("fill") ?? "").not.toMatch(RAW_COLOUR);
      expect(element.getAttribute("stroke") ?? "").not.toMatch(RAW_COLOUR);
    }
  });
});
