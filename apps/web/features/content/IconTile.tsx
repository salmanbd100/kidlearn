"use client";

import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "motion/react";
import Image from "next/image";
import type { ReactNode } from "react";
import { useAudio } from "@/shared/components/AudioProvider";

const iconTileVariants = cva(
  "group relative inline-flex flex-col items-center justify-center gap-2 rounded-xl border-2 bg-card text-card-foreground shadow-md transition-[border-color,box-shadow] touch-manipulation focus-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      size: {
        md: "aspect-square min-h-24 min-w-24 p-4",
        lg: "min-w-32 p-2 sm:p-3",
      },
      tone: {
        default: "border-border",
        done: "border-success",
        next: "border-primary shadow-pop",
      },
      isSelected: {
        true: "border-primary shadow-pop",
        false: "",
      },
    },
    defaultVariants: { size: "md", tone: "default", isSelected: false },
  },
);

// A large tile sits in a grid of titles that may wrap; two reserved lines keep every icon at the same height.
const iconTileLabelVariants = cva(
  "text-center font-display text-lg leading-tight",
  {
    variants: {
      size: { md: "", lg: "min-h-[2lh] flex-1" },
    },
    defaultVariants: { size: "md" },
  },
);

const iconTilePictureVariants = cva("flex items-center justify-center", {
  variants: {
    size: {
      md: "flex-1 [&_svg]:size-12",
      lg: "aspect-4/3 w-full overflow-hidden rounded-lg",
    },
  },
  defaultVariants: { size: "md" },
});

export interface IconTileProps extends VariantProps<typeof iconTileVariants> {
  label: string;
  /** Replaces `label` for a screen reader, for a tile whose `badge` says something the label does not. */
  accessibleLabel?: string;
  /** Decorative corner mark. */
  badge?: ReactNode;
  /** Sits under the label. */
  footer?: ReactNode;
  icon?: ReactNode;
  imageSrc?: string;
  audioSrc?: string;
  onPress?: () => void;
  /** A mouse or pen moving onto the tile; never a finger, whose tap already opens it. */
  onHover?: () => void;
  isDisabled?: boolean;
}

const IMAGE_PX = 96;

export function IconTile({
  label,
  accessibleLabel,
  badge,
  footer,
  icon,
  imageSrc,
  audioSrc,
  onPress,
  onHover,
  size,
  tone,
  isSelected,
  isDisabled = false,
}: IconTileProps) {
  const { play } = useAudio();
  const isMotionReduced = useIsMotionReduced();

  return (
    <motion.button
      type="button"
      disabled={isDisabled}
      aria-pressed={isSelected ?? false}
      aria-label={accessibleLabel}
      className={cn(iconTileVariants({ size, tone, isSelected }))}
      whileTap={isMotionReduced ? undefined : { scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 15 }}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") onHover?.();
      }}
      onClick={() => {
        if (audioSrc !== undefined) void play(audioSrc);
        onPress?.();
      }}
    >
      {badge}
      <span className={cn(iconTilePictureVariants({ size }))}>
        {imageSrc === undefined ? (
          icon
        ) : (
          <Image
            src={imageSrc}
            alt=""
            width={IMAGE_PX}
            height={IMAGE_PX}
            className="h-full w-auto object-contain"
          />
        )}
      </span>
      {/* text-lg is the 18px floor for anything a child reads (design.md §3.2). */}
      <span className={cn(iconTileLabelVariants({ size }))}>{label}</span>
      {footer}
    </motion.button>
  );
}
