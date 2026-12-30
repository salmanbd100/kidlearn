"use client";

import { toLocale } from "@kidlearn/i18n";
import { Button, type ButtonProps } from "@kidlearn/ui";
import { useTranslation } from "react-i18next";
import { type Locale, writeLocaleCookie } from "@/shared/lib/locale";

export function LanguageSwitch({
  size = "kid",
  onSwitch,
}: {
  size?: ButtonProps["size"];
  onSwitch?: (locale: Locale) => void;
}) {
  const { t, i18n } = useTranslation();

  const current = toLocale(i18n.resolvedLanguage);
  const next: Locale = current === "en" ? "bn" : "en";
  const nextLabel = t(`language.${next}`);

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      lang={next}
      aria-label={t("language.switchTo", { language: nextLabel })}
      onClick={() => {
        void i18n.changeLanguage(next);
        writeLocaleCookie(next);
        onSwitch?.(next);
      }}
    >
      {nextLabel}
    </Button>
  );
}
