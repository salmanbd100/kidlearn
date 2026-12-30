"use client";

import { STUDENT_NAMESPACE, toLocale } from "@kidlearn/i18n";
import type { NextLessonResponse } from "@kidlearn/types";
import { useIsMotionReduced } from "@kidlearn/ui";
import { Play, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LessonThumbnail } from "./LessonThumbnail";

export interface NextLessonCardProps {
  lesson: NextLessonResponse;
  /** The subject's character, for a lesson with no picture of its own. */
  mascotUrl?: string;
  onOpen: (lessonId: string) => void;
}

/** One tap from home into a lesson, for a child who cannot yet choose a subject and then a topic. */
export function NextLessonCard({
  lesson,
  mascotUrl,
  onOpen,
}: NextLessonCardProps) {
  const { t, i18n } = useTranslation(STUDENT_NAMESPACE);
  const isMotionReduced = useIsMotionReduced();
  const [replay, setReplay] = useState(0);

  return (
    <motion.button
      type="button"
      aria-label={t(lesson.completed ? "home.openAgain" : "home.openNext", {
        title: lesson.title,
      })}
      className="group grid w-full grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 rounded-xl text-left text-foreground touch-manipulation focus-ring sm:grid-cols-[1fr_auto] sm:gap-x-8"
      whileTap={isMotionReduced ? undefined : { scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setReplay((count) => count + 1);
      }}
      onClick={() => onOpen(lesson.id)}
    >
      <span className="aspect-4/3 w-28 shrink-0 overflow-hidden rounded-xl border-3 border-foreground bg-card sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:w-64 lg:w-72 short:w-40">
        <LessonThumbnail
          thumbnail={lesson.thumbnail}
          emoji={lesson.thumbnailEmoji}
          mascotUrl={mascotUrl}
          locale={toLocale(i18n.resolvedLanguage)}
          replay={replay}
        />
      </span>
      <span className="flex min-w-0 flex-col sm:self-end">
        <span className="font-body font-semibold text-lg leading-tight sm:text-xl">
          {t(lesson.completed ? "home.allDone" : "home.next")}
        </span>
        <span className="font-display text-2xl leading-tight wrap-anywhere sm:text-4xl short:text-2xl">
          {lesson.title}
        </span>
      </span>
      {/* The whole width on a phone, where it is the one thing to press. */}
      <span className="col-span-2 flex min-h-16 animate-hop items-center justify-center gap-3 rounded-pill border-3 border-foreground bg-accent px-8 font-display text-3xl text-accent-foreground leading-tight sm:col-span-1 sm:justify-self-start sm:self-start">
        {lesson.completed ? (
          <RotateCcw aria-hidden="true" className="size-7" />
        ) : (
          <Play aria-hidden="true" className="size-7 fill-current" />
        )}
        {t(lesson.completed ? "home.again" : "home.play")}
      </span>
    </motion.button>
  );
}
