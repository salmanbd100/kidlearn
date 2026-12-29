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
      className="group flex w-full items-center gap-3 rounded-xl border-2 border-primary bg-card p-3 text-left text-card-foreground shadow-pop touch-manipulation focus-ring sm:gap-6 sm:p-4"
      whileTap={isMotionReduced ? undefined : { scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setReplay((count) => count + 1);
      }}
      onClick={() => onOpen(lesson.id)}
    >
      <span className="aspect-4/3 w-28 shrink-0 overflow-hidden rounded-lg sm:w-44 short:w-28">
        <LessonThumbnail
          thumbnail={lesson.thumbnail}
          mascotUrl={mascotUrl}
          locale={toLocale(i18n.resolvedLanguage)}
          replay={replay}
        />
      </span>
      {/* The Play label drops under the title on a phone, where beside it there is no room for either. */}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <span className="flex min-w-0 flex-col">
          <span className="font-body text-lg text-muted-foreground leading-tight">
            {t(lesson.completed ? "home.allDone" : "home.next")}
          </span>
          <span className="font-display text-xl leading-tight wrap-anywhere sm:text-3xl">
            {lesson.title}
          </span>
        </span>
        <span className="flex shrink-0 animate-hop items-center gap-2 rounded-pill bg-accent px-4 py-2 font-display text-accent-foreground text-lg leading-tight sm:px-6 sm:py-3 sm:text-2xl">
          {lesson.completed ? (
            <RotateCcw aria-hidden="true" className="size-6" />
          ) : (
            <Play aria-hidden="true" className="size-6 fill-current" />
          )}
          {t(lesson.completed ? "home.again" : "home.play")}
        </span>
      </span>
    </motion.button>
  );
}
