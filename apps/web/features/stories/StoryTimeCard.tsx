"use client";

import { useIsMotionReduced } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { ArrowRight, BookOpen } from "lucide-react";
import { motion } from "motion/react";

// Full width rather than a lone square tile: it lines up with the world grid beneath it, and is
// shorter, which keeps the worlds above the fold on a landscape tablet.
const storyTimeCardVariants = cva(
  "flex min-h-24 w-full items-center gap-4 rounded-xl border-2 border-border p-4 text-left text-card-foreground",
  {
    variants: {
      isOpen: {
        true: "bg-primary/10 shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring",
        false: "border-dashed",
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
      <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-card">
        <BookOpen aria-hidden="true" className="size-9" />
      </span>
      <span className="flex-1 font-display text-2xl leading-tight">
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
