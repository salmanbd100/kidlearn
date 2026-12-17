"use client";

import type { AdminLesson } from "@kidlearn/types";
import { useEffect, useState } from "react";
import { fetchLesson } from "@/features/admin/api/content-api";
import { LoadingState } from "@/shared/components/LoadingState";
import { LessonForm, type LessonFormProps } from "./LessonForm";

export interface LessonEditFormProps extends Omit<LessonFormProps, "existing"> {
  lessonId: string;
}

/** The curriculum list carries no explainer, so editing reads the one lesson first. */
export function LessonEditForm({
  lessonId,
  ...formProps
}: LessonEditFormProps) {
  const [loaded, setLoaded] = useState<{
    id: string;
    lesson?: AdminLesson;
  }>();

  useEffect(() => {
    let isCurrent = true;
    void fetchLesson(lessonId).then((result) => {
      if (isCurrent) {
        setLoaded({
          id: lessonId,
          lesson: result.ok ? result.data : undefined,
        });
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [lessonId]);

  if (loaded?.id !== lessonId) return <LoadingState label="Loading…" />;
  if (loaded.lesson === undefined) {
    return (
      <p role="alert" className="text-destructive text-sm">
        That lesson could not be loaded. Close this and try again.
      </p>
    );
  }
  return <LessonForm key={lessonId} existing={loaded.lesson} {...formProps} />;
}
