"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import { useIsMotionReduced } from "@kidlearn/ui";
import { motion } from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReadAloud } from "@/features/children/active-child";
import { usePreloadNextStep } from "@/features/lesson/use-preload-next-step";
import { BigButton } from "@/shared/components/kid/BigButton";
import { ReadAloudButton } from "@/shared/components/kid/ReadAloudButton";
import type { LessonStepProps } from "./lesson-step-props";

const MASCOT_PX = 320;

export function IntroStep({ lesson, onComplete }: LessonStepProps) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const isReadAloud = useReadAloud();
  const { introAudioUrl } = lesson;
  // Nothing to wait for when no clip plays on arrival: silence must not read as "still loading".
  const [hasNarrationFinished, setHasNarrationFinished] = useState(
    introAudioUrl === null || !isReadAloud,
  );
  // The cards' pictures load while the child listens to the greeting (NFR-PERF-02).
  usePreloadNextStep(lesson, "explain", true);
  const handleNarrationFinished = useCallback(
    () => setHasNarrationFinished(true),
    [],
  );

  useEffect(() => {
    if (
      lesson.assetFallbacks.introAudioUrl &&
      process.env.NODE_ENV !== "production"
    ) {
      // Loud in dev, silent in production: the child hears English either way and the gap is
      // reported via `step_complete`.
      console.warn(
        `[kidlearn] lesson ${lesson.id}: speaking the English narration — no recording for the child's locale`,
      );
    }
  }, [lesson.assetFallbacks.introAudioUrl, lesson.id]);

  return (
    <section
      data-step="intro"
      className="flex flex-1 flex-col items-center justify-between gap-6 py-4 text-center short:flex-row short:py-0"
    >
      <MascotGreeting
        url={lesson.subject.mascot?.url}
        name={lesson.subject.name}
      />

      {/* Beside the mascot on a sideways phone, where stacked it pushed the button off the screen. */}
      <div className="flex w-full flex-col items-center gap-6 short:flex-1 short:gap-4">
        {lesson.introScript === null ? null : (
          <p className="max-w-prose font-display text-2xl text-foreground sm:text-3xl">
            {lesson.introScript}
          </p>
        )}

        <div className="flex w-full items-center justify-center gap-4">
          <ReadAloudButton
            key={lesson.id}
            url={introAudioUrl ?? undefined}
            label={t("readAloud.play")}
            isAutoPlay={isReadAloud}
            onFinished={handleNarrationFinished}
          />

          <BigButton
            size="lg"
            isPulsing={hasNarrationFinished}
            onPress={onComplete}
          >
            {t("intro.letsGo")}
          </BigButton>
        </div>
      </div>
    </section>
  );
}

function MascotGreeting({ url, name }: { url?: string; name: string }) {
  const isMotionReduced = useIsMotionReduced();

  if (url === undefined) return null;

  return (
    <motion.div
      data-testid="intro-mascot"
      className="flex flex-1 items-center justify-center"
      animate={isMotionReduced ? undefined : { y: [0, -12, 0] }}
      transition={{
        duration: 3,
        repeat: Number.POSITIVE_INFINITY,
        ease: "easeInOut",
      }}
    >
      <Image
        src={url}
        alt=""
        title={name}
        width={MASCOT_PX}
        height={MASCOT_PX}
        priority
        className="h-auto max-h-[40dvh] w-auto short:max-h-[60dvh] max-w-full"
      />
    </motion.div>
  );
}
