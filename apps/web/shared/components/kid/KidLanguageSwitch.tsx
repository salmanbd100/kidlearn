"use client";

import { toLocale } from "@kidlearn/i18n";
import { useTranslation } from "react-i18next";
import type { Locale } from "@/shared/lib/locale";

/** Each alphabet's first letter: enough to tell the two apart where a phone has no room for the name. */
const LETTER: Record<Locale, string> = { en: "A", bn: "অ" };

export interface KidLanguageSwitchProps {
  isBusy?: boolean;
  onSwitch: (locale: Locale) => void;
}

/** Shows the language a tap changes to. What the change reaches (a profile or this device) is the caller's to decide. */
export function KidLanguageSwitch({
  isBusy = false,
  onSwitch,
}: KidLanguageSwitchProps) {
  const { t, i18n } = useTranslation();
  const next: Locale = toLocale(i18n.resolvedLanguage) === "en" ? "bn" : "en";
  const name = t(`language.${next}`);

  return (
    <button
      type="button"
      lang={next}
      aria-label={t("language.switchTo", { language: name })}
      // Not `disabled`: that would drop keyboard focus in the middle of the change.
      aria-disabled={isBusy}
      onClick={() => {
        if (!isBusy) onSwitch(next);
      }}
      className="focus-ring inline-flex h-12 min-w-12 shrink-0 touch-manipulation items-center justify-center rounded-pill border-2 border-border bg-card font-body font-semibold text-foreground text-lg transition-colors hover:bg-muted aria-disabled:opacity-60 sm:px-4"
    >
      <span className="sm:hidden">{LETTER[next]}</span>
      <span className="max-sm:hidden">{name}</span>
    </button>
  );
}
