"use client";

import { STUDENT_NAMESPACE } from "@kidlearn/i18n";
import type { HomeWorldResponse } from "@kidlearn/types";
import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { worldGradientStyle } from "@/features/content/worlds";

const worldCardVariants = cva(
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

const MASCOT_PX = 128;

export interface WorldCardProps {
  world: HomeWorldResponse;
  onPress: () => void;
}

export function WorldCard({ world, onPress }: WorldCardProps) {
  const { t } = useTranslation(STUDENT_NAMESPACE);
  const isMotionReduced = useIsMotionReduced();
  const style = worldGradientStyle(world.palette);
  // Both counts are missing while the web app is live ahead of the API; the world then opens as it always did.
  const { lessonsTotal, lessonsDone } = world;
  const hasProgress = lessonsTotal > 0;
  const state =
    lessonsTotal === 0
      ? "empty"
      : hasProgress && lessonsDone === lessonsTotal
        ? "done"
        : "open";
  const counts = { done: lessonsDone, total: lessonsTotal };
  const className = cn(
    worldCardVariants({ state }),
    style === undefined && "bg-card",
  );

  const content = (
    <>
      {state === "done" ? (
        <span
          aria-hidden="true"
          data-testid="world-finished"
          className="absolute -top-2 -right-2 z-10 flex size-10 items-center justify-center rounded-pill border-2 border-card bg-success text-success-foreground shadow-md"
        >
          <Check className="size-6" strokeWidth={3} />
        </span>
      ) : null}
      <span className="flex flex-1 items-center justify-center">
        {world.mascot === null ? null : (
          <Image
            src={world.mascot.url}
            alt=""
            width={MASCOT_PX}
            height={MASCOT_PX}
            className="h-20 w-auto rounded-2xl object-contain sm:h-28 short:h-20"
          />
        )}
      </span>

      {/* On its own plate: the gradient is content data and cannot be trusted to
          contrast with any text laid directly over it (design.md §2.3). */}
      <span className="flex max-w-full flex-col items-center rounded-2xl bg-card px-3 py-2 text-center text-card-foreground sm:px-5">
        <span className="font-display text-lg leading-tight sm:text-xl">
          {world.name}
        </span>
        {state === "empty" || hasProgress ? (
          <span className="font-body text-lg leading-tight">
            {state === "empty"
              ? t("home.comingSoon")
              : t("world.progress", counts)}
          </span>
        ) : null}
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
      aria-label={
        hasProgress
          ? t("home.openProgress", { name: world.name, ...counts })
          : t("home.open", { name: world.name })
      }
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
