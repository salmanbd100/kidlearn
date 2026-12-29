import type { SubjectSummaryResponse } from "@kidlearn/types";
import type { CSSProperties } from "react";

/** All the paint an object may use: ink, white and its subject's one colour. Nothing outside `subject-art/` uses it. */
export const PAINT = {
  ink: "#3D3A50",
  white: "#FFFFFF",
  accent: "var(--art-accent)",
  tint: "var(--art-tint)",
} as const;

const GREY = "#8F8F9C";

/** The subject's own colour from its palette, softened so that a row of cards stays easy on the eye. */
export function subjectAccentStyle(
  palette: SubjectSummaryResponse["palette"],
): CSSProperties {
  const accent = palette.primary
    ? `color-mix(in oklab, ${palette.primary} 62%, ${GREY})`
    : GREY;
  // `CSSProperties` has no custom properties, so the cast is what lets them through.
  return {
    "--art-accent": accent,
    "--art-tint": `color-mix(in oklab, ${accent} 24%, white)`,
  } as CSSProperties;
}
