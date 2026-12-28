"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type { WorldLessonResponse } from "@kidlearn/types";
import { Sparkles, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconTile } from "./IconTile";

export interface LessonTileProps {
  lesson: WorldLessonResponse;
  onOpen: (lessonId: string) => void;
}

export function LessonTile({ lesson, onOpen }: LessonTileProps) {
  const { t } = useTranslation(STUDENT_NAMESPACE);

  return (
    <IconTile
      label={lesson.title}
      accessibleLabel={t(
        lesson.completed ? "world.openCompleted" : "world.open",
        {
          title: lesson.title,
        },
      )}
      // The same star a finished story wears: a shape, not colour alone (design.md §2.3).
      badge={
        lesson.completed ? (
          <span
            aria-hidden="true"
            data-testid="lesson-finished"
            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-pill bg-muted sm:top-2 sm:right-2 sm:size-10"
          >
            <Star className="size-5 fill-accent text-accent sm:size-7" />
          </span>
        ) : null
      }
      // Decorative stand-in until a thumbnail exists; the title is what carries
      // the meaning and is always visible.
      icon={<Sparkles aria-hidden="true" />}
      imageSrc={lesson.thumbnailUrl ?? undefined}
      audioSrc={lesson.nameAudioUrl ?? undefined}
      size="lg"
      onPress={() => onOpen(lesson.id)}
    />
  );
}
