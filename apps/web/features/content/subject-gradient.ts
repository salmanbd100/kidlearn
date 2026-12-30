import type { SubjectSummaryResponse } from "@kidlearn/types";
import type { CSSProperties } from "react";

/** A pale wash of the subject's colour for its home tile, read as `--subject-tile`; light enough for ink text on any palette. */
export function subjectTileStyle(
  palette: SubjectSummaryResponse["palette"],
): CSSProperties | undefined {
  if (!palette.primary) return undefined;
  // `CSSProperties` has no custom properties, so the cast is what lets this one through.
  return {
    "--subject-tile": `color-mix(in oklab, ${palette.primary} 28%, white)`,
  } as CSSProperties;
}

/** The subject's gradient, or `undefined` when the row has no usable colours, so the caller keeps the card surface instead of a broken string. */
export function subjectGradientStyle(
  palette: SubjectSummaryResponse["palette"],
): CSSProperties | undefined {
  const from = palette.primary;
  if (typeof from !== "string" || from.length === 0) return undefined;

  const to = typeof palette.secondary === "string" ? palette.secondary : from;
  return { backgroundImage: `linear-gradient(160deg, ${from}, ${to})` };
}
