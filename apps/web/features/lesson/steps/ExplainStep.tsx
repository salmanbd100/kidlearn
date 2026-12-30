"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReadAloud } from "@/features/children/active-child";
import { usePreloadNextStep } from "@/features/lesson/use-preload-next-step";
import { useAudio } from "@/shared/components/AudioProvider";
import { BigButton } from "@/shared/components/kid/BigButton";
import { IconControl } from "@/shared/components/kid/IconControl";
import { ReadAloudButton } from "@/shared/components/kid/ReadAloudButton";
import { useSoundEffect } from "@/shared/components/SoundEffects";
import { useFocusWhenDropped } from "@/shared/hooks/use-focus-when-dropped";
import { ExplainerCard } from "../explainer/ExplainerCard";
import type { LessonStepProps } from "./lesson-step-props";

// Bars, not dots: the lesson's own steps are dots at the top, and two rows of the same dots read as one thing.
// Ringed like them, so position reads as filled versus hollow, not by colour (design.md §2.3).
const barVariants = cva("block h-3 rounded-pill border-2", {
  variants: {
    state: {
      seen: "w-6 border-foreground bg-primary",
      current: "w-10 border-foreground bg-accent",
      ahead: "w-6 border-muted-foreground bg-background",
    },
  },
});

const sideSlotVariants = cva("flex w-16 shrink-0 justify-center", {
  variants: { isEmpty: { true: "max-sm:hidden", false: "" } },
});

/** How far a finger travels sideways before it counts as a swipe rather than a wobbly tap. */
const SWIPE_PX = 60;
const HIGHLIGHT_TICK_MS = 100;

/**
 * Lesson step 2 (spec 44, FR-LSN-02): one explainer card at a time. There is nothing to fail — the
 * step completes when the child taps on from the last card, through the same path every step uses.
 */
export function ExplainStep({ lesson, onComplete, locale }: LessonStepProps) {
  const cards = lesson.explainer?.cards ?? [];
  const isEmpty = cards.length === 0;

  usePreloadNextStep(lesson, "activity", true);

  // A lesson published before explainers existed still plays: an empty step is passed straight through.
  const hasSkipped = useRef(false);
  useEffect(() => {
    if (!isEmpty || hasSkipped.current) return;
    hasSkipped.current = true;
    onComplete();
  }, [isEmpty, onComplete]);

  if (isEmpty) return null;
  return <CardPager cards={cards} locale={locale} onComplete={onComplete} />;
}

type Cards = NonNullable<LessonStepProps["lesson"]["explainer"]>["cards"];

function CardPager({
  cards,
  locale,
  onComplete,
}: {
  cards: Cards;
  locale: LessonStepProps["locale"];
  onComplete: () => void;
}) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const isReadAloud = useReadAloud();
  const isMotionReduced = useIsMotionReduced();
  const [position, setPosition] = useState({ index: 0, direction: 1 });
  const index = Math.min(position.index, cards.length - 1);
  const card = cards[index];
  const isLast = index === cards.length - 1;
  const narration = card?.narration?.[locale];
  const narrationUrl = narration?.audio.url;
  const elapsedMs = useNarrationClock(
    narrationUrl,
    narration?.timings !== undefined,
  );
  const titleRef = useFocusWhenDropped<HTMLHeadingElement>(card?.id);
  const swipeStart = useRef<number | undefined>(undefined);
  const playEffect = useSoundEffect();

  // A card's voice ends with the card, as a story page's does: leaving it, or the step, stops the clip.
  const { stop } = useAudio();
  const cardId = card?.id;
  useEffect(() => {
    if (cardId === undefined) return;
    return stop;
  }, [cardId, stop]);

  const goTo = (next: number) => {
    if (next < 0 || next >= cards.length) return;
    setPosition({ index: next, direction: next > index ? 1 : -1 });
    playEffect("page");
  };
  const handleNext = () => (isLast ? onComplete() : goTo(index + 1));

  // Completing stays a deliberate tap on the last card's button; a swipe only moves between cards.
  const handlePointerUp = (event: PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = undefined;
    if (start === undefined) return;
    const travelled = event.clientX - start;
    if (travelled <= -SWIPE_PX) goTo(index + 1);
    else if (travelled >= SWIPE_PX) goTo(index - 1);
  };

  if (card === undefined) return null;

  const offset = isMotionReduced ? 0 : 32 * position.direction;

  return (
    <section
      data-step="explain"
      className="flex flex-1 flex-col items-center gap-4 short:gap-2"
    >
      <div
        className="flex w-full max-w-3xl flex-1 touch-pan-y"
        onPointerDown={(event) => {
          swipeStart.current = event.clientX;
        }}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStart.current = undefined;
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={card.id}
            // The card fills the step, so every card is one size and the buttons never move.
            className="flex w-full"
            initial={{ opacity: 0, x: offset }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -offset }}
            transition={{ duration: 0.2 }}
          >
            <ExplainerCard
              card={card}
              locale={locale}
              elapsedMs={elapsedMs}
              titleRef={titleRef}
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <p role="status" className="sr-only">
        {t("explain.cardOf", { current: index + 1, total: cards.length })}
      </p>
      <ol aria-hidden="true" className="flex items-center gap-2">
        {cards.map((one, dot) => (
          <li
            key={one.id}
            data-dot-card={one.id}
            data-current={dot === index || undefined}
            className={cn(
              barVariants({
                state:
                  dot === index ? "current" : dot < index ? "seen" : "ahead",
              }),
            )}
          />
        ))}
      </ol>

      {/* Back, on, speaker. An empty side slot keeps Next centred, except on a phone, where Next needs the width. */}
      <div className="flex w-full max-w-xl items-center justify-center gap-3 sm:gap-5">
        <div className={cn(sideSlotVariants({ isEmpty: index === 0 }))}>
          {index === 0 ? null : (
            <IconControl
              tone="raised"
              size="primary"
              label={t("explain.back")}
              hasOwnSound
              onPress={() => goTo(index - 1)}
            >
              <ArrowLeft aria-hidden="true" className="size-8" />
            </IconControl>
          )}
        </div>
        <BigButton
          size="lg"
          isPulsing={isLast}
          // The last card's button turns no page, so it keeps the tap sound.
          hasOwnSound={!isLast}
          iconAfter={
            // "Let's play!" between Back and the speaker fills a phone's button by itself.
            <ArrowRight
              aria-hidden="true"
              className={cn(isLast && "max-sm:hidden")}
            />
          }
          onPress={handleNext}
        >
          {isLast ? t("explain.done") : t("explain.next")}
        </BigButton>
        <div
          className={cn(
            sideSlotVariants({ isEmpty: narrationUrl === undefined }),
          )}
        >
          <ReadAloudButton
            key={card.id}
            url={narrationUrl}
            label={t("readAloud.play")}
            isAutoPlay={isReadAloud}
          />
        </div>
      </div>
    </section>
  );
}

/** Milliseconds into `url` while it is the clip being heard and has timings to follow; `undefined` otherwise. */
function useNarrationClock(
  url: string | undefined,
  hasTimings: boolean,
): number | undefined {
  const { playingUrl } = useAudio();
  const isFollowing = hasTimings && url !== undefined && playingUrl === url;
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!isFollowing) return;
    const startedAt = performance.now();
    setElapsedMs(0);
    const tick = setInterval(
      () => setElapsedMs(performance.now() - startedAt),
      HIGHLIGHT_TICK_MS,
    );
    return () => clearInterval(tick);
  }, [isFollowing]);

  return isFollowing ? elapsedMs : undefined;
}
