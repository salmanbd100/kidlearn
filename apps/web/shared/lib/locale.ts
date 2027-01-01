import { DEFAULT_LOCALE, isLocale } from "@kidlearn/i18n";
import { LOCALES, type Locale } from "@kidlearn/types";

export const LOCALE_COOKIE_NAME = "kidlearn_locale";

export const LOCALE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export const SUPPORTED_LOCALES = LOCALES;

export type { Locale };

export { isLocale };

export function readLocaleCookie(): Locale | undefined {
  if (typeof document === "undefined") return undefined;
  const value = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${LOCALE_COOKIE_NAME}=`))
    ?.split("=")[1];
  return isLocale(value) ? value : undefined;
}

/** The first supported language in a most-wanted-first list of tags such as `bn-BD`. */
function firstSupported(tags: readonly string[]): Locale | undefined {
  return tags
    .map((tag) => tag.trim().toLowerCase().split("-")[0])
    .find((language) => isLocale(language));
}

/** The language for a visitor who has not chosen one yet; English when the header names none we support. */
export function localeFromAcceptLanguage(header: string | null): Locale {
  const wanted = (header ?? "")
    .split(",")
    .map((entry) => {
      const [tag = "", ...params] = entry.split(";");
      const q = params.find((param) => param.trim().startsWith("q="));
      return { tag, weight: q ? Number(q.trim().slice(2)) : 1 };
    })
    .filter(({ weight }) => weight > 0)
    .sort((a, b) => b.weight - a.weight);
  return firstSupported(wanted.map(({ tag }) => tag)) ?? DEFAULT_LOCALE;
}

/** What the server would render for this browser: the chosen language, else the browser's own. */
export function readDeviceLocale(): Locale {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  return (
    readLocaleCookie() ?? firstSupported(navigator.languages) ?? DEFAULT_LOCALE
  );
}

/** Only for an explicit language choice: the cookie sets the server's next render, so a session-scoped language must never reach it. */
export function writeLocaleCookie(locale: Locale): void {
  // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in Safari before 18.4, and this cookie must be readable by the server on the next request.
  document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Max-Age=${LOCALE_COOKIE_MAX_AGE_SECONDS}; path=/; SameSite=Lax`;
}
