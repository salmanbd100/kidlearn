import type { Locale } from "@kidlearn/types";
import { LOCALES } from "@kidlearn/types";
import type { ContentDraft } from "./draft-schema.js";

const SCRIPTS: Record<Locale, { name: string; letters: RegExp }> = {
  en: { name: "English", letters: /\p{Script=Latin}/u },
  bn: { name: "Bangla", letters: /\p{Script=Bengali}/u },
};

/** A lesson in one of these subjects may show the words it teaches unchanged in both languages. */
const TAUGHT_LOCALE: Record<string, Locale> = { english: "en", bangla: "bn" };

/** A textbook chapter's topic, such as `c1-english-02-letters-a-to-d`. Older and wider topics have no class in front. */
const TEXTBOOK_TOPIC = /^c[1-5]-/;

/** The slot a quiz sentence leaves for the answer: the app's word, never the child's. */
const BLANK_SLOT = /\{blank\}/g;

type LanguageRule = {
  taught?: Locale;
  /** A Bangla or English textbook is not translated: both fields hold the same text, in the language it teaches. */
  isOneLanguage: boolean;
};

/**
 * The schemas ask only that both languages are there. This refuses one that is blank, or is the other language copied
 * across, which a child reading in that language would see.
 */
export function findLanguageProblems(draft: ContentDraft): string[] {
  const { translations, ...content } = draft;
  const taught =
    draft.kind === "lesson" ? TAUGHT_LOCALE[draft.subject] : undefined;
  const isOneLanguage =
    taught !== undefined &&
    draft.kind === "lesson" &&
    TEXTBOOK_TOPIC.test(draft.topic);
  return [
    ...findInTranslations(translations, {
      taught: isOneLanguage ? taught : undefined,
      isOneLanguage,
    }),
    ...findIn(content, "", { taught, isOneLanguage }),
  ];
}

function findInTranslations(
  translations: ContentDraft["translations"],
  rule: LanguageRule,
): string[] {
  const english = new Map<string, unknown>(Object.entries(translations.en));
  return LOCALES.flatMap((locale) =>
    Object.entries(translations[locale]).flatMap(([field, text]) => {
      const at = `translations.${locale}.${field}`;
      return locale === "bn" && isTranslated(english.get(field), text, rule)
        ? [describeTranslated(at, rule)]
        : checkText(text, locale, at, rule.taught);
    }),
  );
}

function findIn(value: unknown, path: string, rule: LanguageRule): string[] {
  if (typeof value !== "object" || value === null) return [];
  const entries = Object.entries(value);
  const fields = new Map<string, unknown>(entries);
  const isLocalized = LOCALES.every(
    (locale) => typeof fields.get(locale) === "string",
  );
  return entries.flatMap(([key, child]) => {
    const at = path === "" ? key : `${path}.${key}`;
    const locale = LOCALES.find((one) => one === key);
    if (!isLocalized || locale === undefined) return findIn(child, at, rule);
    return locale === "bn" && isTranslated(fields.get("en"), child, rule)
      ? [describeTranslated(at, rule)]
      : checkText(child, locale, at, rule.taught);
  });
}

function isTranslated(
  en: unknown,
  bn: unknown,
  { isOneLanguage }: LanguageRule,
): boolean {
  return isOneLanguage && en !== bn;
}

function describeTranslated(path: string, { taught }: LanguageRule): string {
  const name = SCRIPTS[taught ?? "en"].name;
  return `${path}: this book is in ${name} only, so "en" and "bn" must hold the same ${name} text`;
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
