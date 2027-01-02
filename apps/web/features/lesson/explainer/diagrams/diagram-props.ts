import type { DiagramSpec, Locale } from "@kidlearn/types";

export interface DiagramProps<TSpec extends DiagramSpec> {
  spec: TSpec;
  locale: Locale;
  /** The accessible name, from `describeDiagram`. */
  label: string;
}

/**
 * Every diagram draws in a 320-unit-wide viewBox. On a 360px phone the card leaves it about 280px (StepContainer
 * `px-6`, card `p-4`), so text at 21 units renders at 18px or more — the kid floor, which design.md applies to labels.
 */
export const DIAGRAM_WIDTH = 320;
export const DIAGRAM_FONT = 21;

/** Capped by height too, so in landscape the card's Next button stays on screen (design.md §11). */
export const DIAGRAM_SVG_CLASS = "h-auto max-h-[55dvh] w-full";

/** Roughly how wide a label renders: Latin and Bangla digits and short words run at about 0.6em a character. */
export function labelWidth(text: string, fontSize = DIAGRAM_FONT): number {
  return text.length * fontSize * 0.6 + 6;
}

/** A `useId` value that is safe inside `url(#…)` as it stands: `CSS.escape` does not exist on the server. */
export function svgId(id: string): string {
  return id.replace(/[^\w-]/g, "");
}
