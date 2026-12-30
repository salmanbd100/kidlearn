"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import {
  type ActivityDefinition,
  type Locale,
  readActivityDefinition,
} from "@kidlearn/types";
import { useIsMotionReduced } from "@kidlearn/ui";
import { motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReadAloud } from "@/features/children/active-child";
import { oopsAudioUrl } from "@/shared/components/kid/feedback-audio";
import { KeyText } from "@/shared/components/kid/KeyText";
import { ReadAloudButton } from "@/shared/components/kid/ReadAloudButton";
import { useSoundEffect } from "@/shared/components/SoundEffects";
import { ActivityUnavailable } from "./ActivityUnavailable";
import { FeedbackLayer } from "./FeedbackLayer";
import { renderActivity } from "./registry";
import { useActivityFeedback } from "./use-activity-feedback";

export const CELEBRATION_MS = 1500;
const WIN_DELAY_MS = 300;

export interface ActivityEngineProps {
  definition: unknown;
  locale: Locale;
  onComplete: () => void;
}

export function ActivityEngine({
  definition,
  locale,
  onComplete,
}: ActivityEngineProps) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const parsed = useMemo(
    () => readActivityDefinition(definition),
    [definition],
  );

  useEffect(() => {
    if (parsed.success) return;
    // Unconditional, not dev-gated: a payload that fails to render is a content incident and this
    // is its only trace.
    // Log the issue list; Zod's `message` is a JSON blob.
    console.error(
      "[kidlearn] activity payload failed validation",
      parsed.error.issues,
    );
  }, [parsed]);

  if (!parsed.success) {
    return (
      <ActivityUnavailable
        message={t("activity.oops")}
        audioUrl={oopsAudioUrl(locale)}
        onSkip={onComplete}
      />
    );
  }

  return (
    <PlayableActivity
      definition={parsed.data}
      locale={locale}
      onComplete={onComplete}
    />
  );
}

/** Split from the parse so the hooks stay unconditional. */
function PlayableActivity({
  definition,
  locale,
  onComplete,
}: {
  definition: ActivityDefinition;
  locale: Locale;
  onComplete: () => void;
}) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const isReadAloud = useReadAloud();
  const { feedback, canvasRef } = useActivityFeedback(locale);
  const [isCelebrating, setIsCelebrating] = useState(false);

  // The timer and a tap-through can race; report the step once.
  const hasCompleted = useRef(false);
  const finish = useCallback(() => {
    if (hasCompleted.current) return;
    hasCompleted.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (!isCelebrating) return;
    const timer = window.setTimeout(finish, CELEBRATION_MS);
    return () => window.clearTimeout(timer);
  }, [isCelebrating, finish]);

  const handleActivityComplete = useCallback(() => setIsCelebrating(true), []);

  return (
    <div
      data-testid="activity-engine"
      // The instruction sits right above the board, and beside it only on a sideways phone, which has
      // ~240px: room for the board or a control, not both (design.md §6).
      className="relative flex flex-1 flex-col gap-4 roomy:gap-6 short:flex-row short:items-center short:justify-center"
    >
      {/* The schema guarantees one of the two (NFR-A11Y-01): text a Class 3+ child reads, audio a Class 1 child hears. */}
      <div className="flex items-center justify-center gap-4 short:max-w-52 short:shrink-0 short:flex-col">
        {definition.instruction === undefined ? null : (
          <p
            data-testid="activity-instruction"
            className="max-w-prose text-center font-display text-2xl text-foreground leading-tight sm:text-3xl short:text-2xl"
          >
            <KeyText text={definition.instruction[locale]} isQuestion />
          </p>
        )}
        <ReadAloudButton
          url={definition.instructionAudio?.[locale].url}
          label={t("readAloud.play")}
          isAutoPlay={isReadAloud}
        />
      </div>

      {renderActivity({
        definition,
        locale,
        feedback,
        onActivityComplete: handleActivityComplete,
      })}

      <FeedbackLayer canvasRef={canvasRef} />

      {isCelebrating ? <Celebration onSkip={finish} /> : null}
    </div>
  );
}

function Celebration({ onSkip }: { onSkip: () => void }) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const isMotionReduced = useIsMotionReduced();
  const playEffect = useSoundEffect();

  // A beat behind, so the last answer's own cheer is heard first.
  useEffect(() => {
    const timer = window.setTimeout(() => playEffect("win"), WIN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [playEffect]);

  return (
    <motion.button
      type="button"
      data-testid="activity-celebration"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 touch-manipulation"
      initial={isMotionReduced ? false : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onClick={onSkip}
    >
      <span
        role="status"
        className="font-display text-4xl text-foreground sm:text-5xl"
      >
        {t("activity.celebrate")}
      </span>
    </motion.button>
  );
}
