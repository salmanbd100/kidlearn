"use client";

import { toLocale } from "@kidlearn/i18n";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAudio } from "@/shared/components/AudioProvider";
import type { Locale } from "@/shared/lib/locale";

export const SCREEN_NARRATION_KEYS = [
  "selectProfile",
  "home",
  "subject",
  "stories",
  "exitConfirm",
] as const;

export type ScreenNarrationKey = (typeof SCREEN_NARRATION_KEYS)[number];

export function screenNarrationUrl(
  key: ScreenNarrationKey,
  locale: Locale,
): string {
  return `/audio/ui/${key}.${locale}.mp3`;
}

/** `isAutoPlay` is the child's read-aloud preference (`useReadAloud`); off, the screen stays quiet. */
export function useScreenNarration(
  key: ScreenNarrationKey,
  isAutoPlay: boolean,
): void {
  const { play } = useAudio();
  const { i18n } = useTranslation();
  const locale = toLocale(i18n.resolvedLanguage);

  useEffect(() => {
    if (!isAutoPlay) return;
    void play(screenNarrationUrl(key, locale), { interrupt: true });
  }, [play, key, locale, isAutoPlay]);
}
