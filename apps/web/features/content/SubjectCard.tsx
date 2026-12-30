"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type { GradeLevelValue, HomeSubjectResponse } from "@kidlearn/types";
import { useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { FinishedBadge } from "@/features/content/FinishedBadge";
import { SubjectProgress } from "@/features/content/SubjectProgress";
import { SubjectArt } from "@/features/content/subject-art/SubjectArt";
import { subjectTileStyle } from "@/features/content/subject-gradient";

const subjectCardVariants = cva(
  // Laid out by its own width, not the screen's: picture on top in a narrow tile, beside the words in a wide one.
  "relative flex w-full flex-col gap-1 rounded-xl border-2 bg-(--subject-tile,var(--muted)) p-2 text-foreground in-[.high-contrast]:border-border in-[.high-contrast]:bg-card @2xs:flex-row @2xs:items-center @2xs:gap-3 @2xs:p-3",
  {
    variants: {
      state: {
        open: "border-transparent shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring",
        done: "border-success shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring",
        // Flat and not a button, but not greyed: a grey card reads as broken, and its words say why it is shut.
        empty: "border-transparent",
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
  const tileStyle = subjectTileStyle(subject.palette);
  const className = subjectCardVariants({ state });

  const content = (
    <>
      {state === "done" ? <FinishedBadge /> : null}
      <SubjectArt
        icon={subject.icon}
        gradeLevel={gradeLevel}
        palette={subject.palette}
        className="aspect-3/2 w-full shrink-0 rounded-lg @2xs:w-2/5"
      />

      <span className="flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-1.5 py-2 text-center @2xs:items-start @2xs:py-0 @2xs:text-left">
        <span className="max-w-full font-display text-lg leading-tight wrap-anywhere @[9rem]:text-xl @sm:text-3xl">
          {subject.name}
        </span>
        {state === "empty" ? null : (
          <SubjectProgress done={lessonsDone} total={lessonsTotal} />
        )}
        <span className="font-body font-semibold text-lg leading-tight">
          {state === "empty"
            ? t("home.comingSoon")
            : t("subject.progress", counts)}
        </span>
      </span>
    </>
  );

  if (state === "empty") {
    return (
      <div className={className} style={tileStyle}>
        {content}
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      aria-label={t("home.openProgress", { name: subject.name, ...counts })}
      className={className}
      style={tileStyle}
      whileTap={isMotionReduced ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onClick={onPress}
    >
      {content}
    </motion.button>
  );
}
