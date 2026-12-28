"use client";

import { STUDENT_NAMESPACE, toLocale } from "@kidlearn/i18n";
import type { WorldLessonResponse } from "@kidlearn/types";
import { Check, Play } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IconTile } from "./IconTile";
import { LessonThumbnail } from "./LessonThumbnail";

export interface LessonTileProps {
  lesson: WorldLessonResponse;
  /** The first lesson this child has not finished: pointed at, never enforced. */
  isNext?: boolean;
  /** Stands in when the lesson has no picture of its own. */
  mascotUrl?: string;
  onOpen: (lessonId: string) => void;
}

export function LessonTile({
  lesson,
  isNext = false,
  mascotUrl,
  onOpen,
}: LessonTileProps) {
  const { t, i18n } = useTranslation(STUDENT_NAMESPACE);
  const [replay, setReplay] = useState(0);
  const state = lesson.completed ? "done" : isNext ? "next" : "default";

  return (
    <IconTile
      label={lesson.title}
      accessibleLabel={t(ACCESSIBLE_LABEL[state], { title: lesson.title })}
      // A tick and a word as well as the green, so "finished" never rests on colour (design.md §2.3).
      badge={
        state === "done" ? (
          <span
            aria-hidden="true"
            data-testid="lesson-finished"
            className="absolute -top-2 -right-2 z-10 flex size-10 items-center justify-center rounded-pill border-2 border-card bg-success text-success-foreground shadow-md"
          >
            <Check className="size-6" strokeWidth={3} />
          </span>
        ) : null
      }
      icon={
        <LessonThumbnail
          thumbnail={lesson.thumbnail}
          mascotUrl={mascotUrl}
          locale={toLocale(i18n.resolvedLanguage)}
          replay={replay}
        />
      }
      footer={
        // Every tile keeps the row, so titles line up across finished and unfinished lessons.
        <span className="flex min-h-9 items-center justify-center">
          {state === "done" ? (
            <span className="rounded-pill bg-success px-4 py-1 font-display text-lg text-success-foreground leading-tight">
              {t("world.done")}
            </span>
          ) : state === "next" ? (
            <span className="flex animate-hop items-center gap-1 rounded-pill bg-accent px-4 py-1 font-display text-accent-foreground text-lg leading-tight">
              <Play aria-hidden="true" className="size-5 fill-current" />
              {t("world.playNext")}
            </span>
          ) : null}
        </span>
      }
      imageSrc={lesson.thumbnailUrl ?? undefined}
      audioSrc={lesson.nameAudioUrl ?? undefined}
      size="lg"
      tone={state}
      onHover={() => setReplay((count) => count + 1)}
      onPress={() => onOpen(lesson.id)}
    />
  );
}

const ACCESSIBLE_LABEL = {
  done: "world.openCompleted",
  next: "world.openNext",
  default: "world.open",
} as const;
