"use client";

import { Button, type ButtonProps, useIsMotionReduced } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useAudio } from "@/shared/components/AudioProvider";

const bigButtonVariants = cva("gap-3", {
  variants: {
    size: {
      md: "min-h-16 min-w-16",
      /** Capped so a tablet gets a button, not a bar across the screen. */
      lg: "min-h-20 w-full max-w-md text-xl short:min-h-16",
      /** 96px: the sole action on a screen with no way back, sized to be found without looking. */
      xl: "min-h-24 w-full max-w-md text-2xl short:min-h-16",
    },
    /** "Your turn now" cue. `motion-safe:` only: the CSS keyframe is already neutralised under reduced motion. */
    isPulsing: {
      true: "motion-safe:animate-pulse",
      false: "",
    },
  },
  defaultVariants: { size: "md", isPulsing: false },
});

const BUTTON_VARIANT_BY_TONE = {
  primary: "default",
  secondary: "secondary",
  success: "success",
  danger: "destructive",
} as const satisfies Record<string, NonNullable<ButtonProps["variant"]>>;

export type BigButtonVariant = keyof typeof BUTTON_VARIANT_BY_TONE;

export interface BigButtonProps extends VariantProps<typeof bigButtonVariants> {
  children: ReactNode;
  variant?: BigButtonVariant;
  icon?: ReactNode;
  audioSrc?: string;
  /** For a button that makes a sound of its own, such as a page turn. */
  hasOwnSound?: boolean;
  onPress?: () => void;
  isDisabled?: boolean;
}

export function BigButton({
  children,
  variant = "primary",
  size,
  isPulsing,
  icon,
  audioSrc,
  hasOwnSound = false,
  onPress,
  isDisabled = false,
}: BigButtonProps) {
  const { play } = useAudio();
  const isMotionReduced = useIsMotionReduced();

  return (
    <Button
      asChild
      variant={BUTTON_VARIANT_BY_TONE[variant]}
      size="kidPrimary"
      className={bigButtonVariants({ size, isPulsing })}
    >
      <motion.button
        type="button"
        disabled={isDisabled}
        data-tap-sound={hasOwnSound ? "off" : undefined}
        // Transform and opacity only (design.md §5.2): a spring press.
        whileTap={isMotionReduced ? undefined : { scale: 0.94 }}
        transition={{ type: "spring", stiffness: 400, damping: 15 }}
        onClick={() => {
          if (audioSrc !== undefined) void play(audioSrc);
          onPress?.();
        }}
      >
        {icon}
        <span>{children}</span>
      </motion.button>
    </Button>
  );
}
