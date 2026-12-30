"use client";

import { useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { StoryBookArt } from "./StoryBookArt";

// Full width rather than a lone square tile: it lines up with the subject grid above it, and is
// shorter, so it reads as a second choice after the subjects.
const storyTimeCardVariants = cva(
  "flex min-h-24 w-full items-center gap-4 rounded-xl border-2 bg-secondary/25 px-4 py-3 text-left text-foreground in-[.high-contrast]:border-border in-[.high-contrast]:bg-card sm:gap-6 sm:px-6",
  {
    variants: {
      isOpen: {
        true: "border-transparent shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring",
        false: "border-border border-dashed",
      },
    },
  },
);

export interface StoryTimeCardProps {
  label: string;
  /** Set while the library is empty: shown in place of the arrow, and the card stops being a button. */
  comingSoonLabel?: string;
  onPress: () => void;
}

export function StoryTimeCard({
  label,
  comingSoonLabel,
  onPress,
}: StoryTimeCardProps) {
  const isMotionReduced = useIsMotionReduced();
  const isOpen = comingSoonLabel === undefined;

  const content = (
    <>
      <StoryBookArt className="w-24 shrink-0 sm:w-32" />
      <span className="flex-1 font-display text-2xl leading-tight sm:text-3xl">
        {label}
      </span>
      {isOpen ? (
        <ArrowRight aria-hidden="true" className="size-8 shrink-0" />
      ) : (
        <span className="rounded-2xl bg-muted px-3 py-2 text-center font-body text-lg leading-tight">
          {comingSoonLabel}
        </span>
      )}
    </>
  );

  if (!isOpen) {
    return <div className={storyTimeCardVariants({ isOpen })}>{content}</div>;
  }

  return (
    <motion.button
      type="button"
      className={storyTimeCardVariants({ isOpen })}
      whileTap={isMotionReduced ? undefined : { scale: 0.98 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onClick={onPress}
    >
      {content}
    </motion.button>
  );
}
