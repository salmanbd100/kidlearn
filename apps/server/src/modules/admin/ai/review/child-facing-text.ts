import { LOCALES, type Locale } from "@kidlearn/types";

/**
 * Every string a child could read or hear in a draft, per locale. Found by shape rather than by a list of fields:
 * child-facing text is always keyed by locale and internal text (objectives, illustration prompts, character sheets)
 * never is, so a field added to a payload later is moderated without anyone remembering to add it here.
 */
export function childFacingText(draft: unknown): Record<Locale, string[]> {
  const found: Record<Locale, string[]> = { en: [], bn: [] };
  collect(draft, found);
  return found;
}

function collect(value: unknown, found: Record<Locale, string[]>): void {
  if (typeof value !== "object" || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    const locale = LOCALES.find((one) => one === key);
    if (locale !== undefined && typeof child === "string") {
      if (child.trim() !== "") found[locale].push(child);
    } else {
      collect(child, found);
    }
  }
}
