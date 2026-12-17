import type { DiagramSpec, Locale } from "@kidlearn/types";
import type { TFunction } from "i18next";

const NUMBER_LOCALE: Record<Locale, string> = { en: "en", bn: "bn-BD" };

/** Diagram numerals follow the locale: Bangla digits under `bn` (design.md "Diagrams (spec 44)"). */
export function formatDiagramNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[locale]).format(value);
}

/** The diagram's accessible name: its caption when the author wrote one, otherwise built from the data. */
export function describeDiagram(
  spec: DiagramSpec,
  locale: Locale,
  t: TFunction,
): string {
  if (spec.caption) return spec.caption[locale];
  const n = (value: number) => formatDiagramNumber(value, locale);

  switch (spec.kind) {
    case "number-line": {
      const parts = [
        t("explain.diagram.numberLine", { min: n(spec.min), max: n(spec.max) }),
        ...(spec.jumps ?? []).map((jump) =>
          t("explain.diagram.numberLineJump", {
            from: n(jump.from),
            to: n(jump.to),
          }),
        ),
      ];
      const marked = [...(spec.marks ?? []), ...(spec.highlight ?? [])];
      if (marked.length > 0) {
        parts.push(
          t("explain.diagram.numberLineMarked", {
            values: [...new Set(marked)].map(n).join(", "),
          }),
        );
      }
      return parts.join(", ");
    }
    case "ten-frame":
      return t("explain.diagram.tenFrame", {
        filled: n(spec.filled),
        capacity: n(10 * spec.frames),
      });
    case "fraction-bar": {
      const own = t("explain.diagram.fractionBar", {
        shaded: n(spec.shaded),
        parts: n(spec.parts),
      });
      if (!spec.compareWith) return own;
      return `${own}, ${t("explain.diagram.fractionCompare", {
        shaded: n(spec.compareWith.shaded),
        parts: n(spec.compareWith.parts),
      })}`;
    }
    case "labelled-image":
      return t("explain.diagram.labelledImage", {
        labels: spec.labels.map((label) => label.text[locale]).join(", "),
      });
    case "bar-chart":
      return t("explain.diagram.barChart", {
        bars: spec.bars
          .map((bar) =>
            t("explain.diagram.bar", {
              label: bar.label[locale],
              value: spec.unit
                ? `${n(bar.value)} ${spec.unit[locale]}`
                : n(bar.value),
            }),
          )
          .join("; "),
      });
  }
}
