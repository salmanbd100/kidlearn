"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type { HomeSubjectResponse } from "@kidlearn/types";
import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { FinishedBadge } from "@/features/content/FinishedBadge";
import { SubjectIcon } from "@/features/content/SubjectIcon";
import { subjectGradientStyle } from "@/features/content/subject-gradient";

const subjectCardVariants = cva(
  "relative flex min-h-44 w-full flex-col items-center justify-end gap-3 rounded-xl border-2 p-3 shadow-md sm:p-4",
  {
    variants: {
      state: {
        open: "border-border transition-[border-color,box-shadow] touch-manipulation focus-ring",
        done: "border-success transition-[border-color,box-shadow] touch-manipulation focus-ring",
        // Drained of colour, not faded: the words on it still have to be read.
        empty: "border-border saturate-25 shadow-none",
      },
    },
  },
);

export interface SubjectCardProps {
  subject: HomeSubjectResponse;
  onPress: () => void;
}

export function SubjectCard({ subject, onPress }: SubjectCardProps) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const isMotionReduced = useIsMotionReduced();
  const style = subjectGradientStyle(subject.palette);
  const { lessonsTotal, lessonsDone } = subject;
  const state =
    lessonsTotal === 0
      ? "empty"
      : lessonsDone === lessonsTotal
        ? "done"
        : "open";
  const counts = { done: lessonsDone, total: lessonsTotal };
  const className = cn(
    subjectCardVariants({ state }),
    style === undefined && "bg-card",
  );

  const content = (
    <>
      {state === "done" ? <FinishedBadge /> : null}
      <span className="flex flex-1 items-center justify-center">
        <SubjectIcon icon={subject.icon} />
      </span>

      {/* On its own plate: the gradient is content data and cannot be trusted to
          contrast with any text laid directly over it (design.md §2.3). */}
      <span className="flex max-w-full flex-col items-center rounded-2xl bg-card px-3 py-2 text-center text-card-foreground sm:px-5">
        <span className="font-display text-lg leading-tight sm:text-xl">
          {subject.name}
        </span>
        <span className="font-body text-lg leading-tight">
          {state === "empty"
            ? t("home.comingSoon")
            : t("subject.progress", counts)}
        </span>
      </span>
    </>
  );

  if (state === "empty") {
    return (
      <div className={className} style={style}>
        {content}
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      aria-label={t("home.openProgress", { name: subject.name, ...counts })}
      className={className}
      style={style}
      whileTap={isMotionReduced ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onClick={onPress}
    >
      {content}
    </motion.button>
  );
}
