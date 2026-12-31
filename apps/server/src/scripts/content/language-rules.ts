import type { Locale } from "@kidlearn/types";
import { LOCALES } from "@kidlearn/types";
import type { ContentDraft } from "./draft-schema.js";

const SCRIPTS: Record<Locale, { name: string; letters: RegExp }> = {
  en: { name: "English", letters: /\p{Script=Latin}/u },
  bn: { name: "Bangla", letters: /\p{Script=Bengali}/u },
};

/** A lesson in one of these subjects shows the words it teaches unchanged in both languages. */
const TAUGHT_LOCALE: Record<string, Locale> = { english: "en", bangla: "bn" };

/** The slot a quiz sentence leaves for the answer: the app's word, never the child's. */
const BLANK_SLOT = /\{blank\}/g;

/**
 * The schemas ask only that both languages are there. This refuses one that is blank, or is the other language copied
 * across, which a child reading in that language would see.
 */
export function findLanguageProblems(draft: ContentDraft): string[] {
  const { translations, ...content } = draft;
  const taught =
    draft.kind === "lesson" ? TAUGHT_LOCALE[draft.subject] : undefined;
  return [
    ...LOCALES.flatMap((locale) =>
      Object.entries(translations[locale]).flatMap(([field, text]) =>
        checkText(text, locale, `translations.${locale}.${field}`),
      ),
    ),
    ...findIn(content, "", taught),
  ];
}

function findIn(
  value: unknown,
  path: string,
  taught: Locale | undefined,
): string[] {
  if (typeof value !== "object" || value === null) return [];
  const entries = Object.entries(value);
  const isLocalized = LOCALES.every((locale) =>
    entries.some(([key, text]) => key === locale && typeof text === "string"),
  );
  return entries.flatMap(([key, child]) => {
    const at = path === "" ? key : `${path}.${key}`;
    const locale = LOCALES.find((one) => one === key);
    return isLocalized && locale !== undefined
      ? checkText(child, locale, at, taught)
      : findIn(child, at, taught);
  });
}

function checkText(
  value: unknown,
  locale: Locale,
  path: string,
  taught?: Locale,
): string[] {
  if (typeof value !== "string") return [];
  if (value.trim() === "") return [`${path}: this is blank`];

  const words = value.replace(BLANK_SLOT, "");
  const other = locale === "en" ? "bn" : "en";
  const isOtherLanguage =
    SCRIPTS[other].letters.test(words) && !SCRIPTS[locale].letters.test(words);
  return isOtherLanguage && taught !== other
    ? [`${path}: "${value}" is not ${SCRIPTS[locale].name}`]
    : [];
}
