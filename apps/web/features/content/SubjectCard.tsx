"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type { GradeLevelValue, HomeSubjectResponse } from "@kidlearn/types";
import { useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { FinishedBadge } from "@/features/content/FinishedBadge";
import { SubjectArt } from "@/features/content/subject-art/SubjectArt";

const subjectCardVariants = cva(
  "relative flex w-full flex-col gap-1.5 rounded-xl border-2 bg-card p-1.5 text-card-foreground sm:gap-2 sm:p-2",
  {
    variants: {
      state: {
        open: "border-border shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring",
        done: "border-success shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring",
        // Flat and not a button, but not greyed: a grey card reads as broken, and its words say why it is shut.
        empty: "border-border",
      },
    },
  },
);

export interface SubjectCardProps {
  subject: HomeSubjectResponse;
  /** The child's class: every class has its own picture for a subject. */
  gradeLevel: GradeLevelValue;
  onPress: () => void;
}

export function SubjectCard({
  subject,
  gradeLevel,
  onPress,
}: SubjectCardProps) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const isMotionReduced = useIsMotionReduced();
  const { lessonsTotal, lessonsDone } = subject;
  const state =
    lessonsTotal === 0
      ? "empty"
      : lessonsDone === lessonsTotal
        ? "done"
        : "open";
  const counts = { done: lessonsDone, total: lessonsTotal };
  const className = subjectCardVariants({ state });

  const content = (
    <>
      {state === "done" ? <FinishedBadge /> : null}
      <SubjectArt
        icon={subject.icon}
        gradeLevel={gradeLevel}
        palette={subject.palette}
        className="aspect-3/2 w-full rounded-lg"
      />

      <span className="flex w-full flex-1 flex-col items-center justify-center p-2 text-center">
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
    return <div className={className}>{content}</div>;
  }

  return (
    <motion.button
      type="button"
      aria-label={t("home.openProgress", { name: subject.name, ...counts })}
      className={className}
      whileTap={isMotionReduced ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onClick={onPress}
    >
      {content}
    </motion.button>
  );
}
