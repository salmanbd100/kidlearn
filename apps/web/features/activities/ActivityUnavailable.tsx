"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import { ArrowRight, Moon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useReadAloud } from "@/features/children/active-child";
import { BigButton } from "@/shared/components/kid/BigButton";
import { ReadAloudButton } from "@/shared/components/kid/ReadAloudButton";

export function ActivityUnavailable({
  message,
  audioUrl,
  onSkip,
}: {
  message: string;
  audioUrl?: string;
  onSkip: () => void;
}) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const isReadAloud = useReadAloud();

  return (
    <div
      data-testid="activity-oops"
      className="flex flex-1 flex-col items-center justify-center gap-8 text-center"
    >
      <Moon
        aria-hidden="true"
        className="size-24 text-muted-foreground"
        strokeWidth={1.5}
      />
      <p className="max-w-prose font-display text-2xl text-foreground">
        {message}
      </p>
      <ReadAloudButton
        url={audioUrl}
        label={t("readAloud.play")}
        isAutoPlay={isReadAloud}
      />
      <BigButton
        size="lg"
        isPulsing
        icon={<ArrowRight aria-hidden="true" />}
        onPress={onSkip}
      >
        {t("activity.skip")}
      </BigButton>
    </div>
  );
}
