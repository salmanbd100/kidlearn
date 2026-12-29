import type { Locale } from "@kidlearn/types";

const NUMBER_LOCALE: Record<Locale, string> = { en: "en", bn: "bn-BD" };

/** For numbers drawn outside a translated string; inside one, use `{{value, number}}`. Bangla digits under `bn`. */
export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(NUMBER_LOCALE[locale]).format(value);
}
