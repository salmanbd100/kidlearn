import { isLocale } from "@kidlearn/i18n";
import { cookies, headers } from "next/headers";
import {
  LOCALE_COOKIE_NAME,
  type Locale,
  localeFromAcceptLanguage,
} from "./locale";

/** The language this request is rendered in: the one the visitor chose, else the browser's. Server only. */
export async function requestLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE_NAME)?.value;
  return isLocale(chosen)
    ? chosen
    : localeFromAcceptLanguage((await headers()).get("accept-language"));
}
