"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import type { Locale, QuizHint } from "@kidlearn/types";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ReadAloudButton } from "@/shared/components/kid/ReadAloudButton";
import { useFocusWhenDropped } from "@/shared/hooks/use-focus-when-dropped";

/**
 * The hints a child has opened, in order (FR-QUIZ-09). Mounted, empty, with the hint button: a live region has to
 * exist before its text arrives to be announced — so it is `sr-only` while empty, never `hidden`.
 */
export function HintList({
  hints,
  locale,
}: {
  hints: readonly QuizHint[];
  locale: Locale;
}) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  // Opening the last hint takes the button away from under the focus.
  const ref = useFocusWhenDropped<HTMLOListElement>(hints.length, {
    skipArrival: true,
  });

  // The page scrolls on a small phone, so the hint just asked for can open off the screen.
  useEffect(() => {
    if (hints.length === 0) return;
    ref.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [ref, hints.length]);

  return (
    <ol
      ref={ref}
      tabIndex={-1}
      aria-live="polite"
      data-testid="quiz-hints"
      className="flex w-full max-w-2xl shrink-0 flex-col gap-2 outline-none empty:sr-only landscape:w-1/3 landscape:self-start"
    >
      {hints.map((hint, index) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: hints only append, and two may read the same.
          key={index}
          className="flex items-center gap-3 rounded-lg border-2 border-accent bg-card px-4 py-2 text-card-foreground text-lg"
        >
          <p className="flex-1">
            <span className="sr-only">
              {t("quiz.hintLabel", { number: index + 1 })}{" "}
            </span>
            {hint[locale]}
          </p>
          {/* Hidden until the hint payload carries a clip: no hint has audio yet (spec 48 Req. 4). */}
          <ReadAloudButton label={t("readAloud.play")} isAutoPlay={false} />
        </li>
      ))}
    </ol>
  );
}
