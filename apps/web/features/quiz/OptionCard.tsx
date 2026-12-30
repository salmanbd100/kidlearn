"use client";

import type { ImageAssetRef, Locale } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import Image from "next/image";
import { CardLabel } from "@/shared/components/kid/CardLabel";
import { StatusMark } from "@/shared/components/kid/StatusMark";

const optionCardVariants = cva(
  "relative flex w-full flex-col items-center justify-center gap-2 rounded-lg border-4 bg-card p-3 text-card-foreground shadow-md transition-opacity touch-manipulation focus-ring",
  {
    variants: {
      shape: {
        // A phone's card is as wide as the screen, so the picture sits beside its word and both can be big.
        text: "min-h-24 flex-row gap-4 landscape:flex-col landscape:gap-2 roomy:min-h-44 roomy:flex-col roomy:gap-3 roomy:p-5 short:min-h-16 short:flex-row short:p-1",
        picture: "aspect-square min-h-24",
      },
      state: {
        idle: "border-border",
        correct: "border-success shadow-pop motion-safe:scale-105",
        // Still readable: a tried card a child can see tells them more than one that vanished.
        tried: "border-border opacity-40",
      },
    },
    defaultVariants: { shape: "text", state: "idle" },
  },
);

const IMAGE_PX = 256;

/** A number or a letter: up to this many characters, three answers fit side by side on the narrowest phone. */
export const SHORT_ANSWER_CHARS = 3;

export interface OptionCardProps {
  optionId: string;
  shape: "text" | "picture";
  state: "idle" | "correct" | "tried";
  label: string | undefined;
  image: ImageAssetRef | undefined;
  locale: Locale;
  triedLabel: string;
  correctLabel: string;
  pictureLabel: string;
  onSelect: () => void;
}

export function OptionCard({
  optionId,
  shape,
  state,
  label,
  image,
  locale,
  triedLabel,
  correctLabel,
  pictureLabel,
  onSelect,
}: OptionCardProps) {
  const isTried = state === "tried";

  return (
    <button
      type="button"
      data-testid={`quiz-option-${optionId}`}
      data-state={state}
      // `aria-disabled`, not `disabled`: a disabled button drops out of the tab order mid-answer.
      aria-disabled={isTried}
      className={cn(optionCardVariants({ shape, state }))}
      onClick={onSelect}
    >
      {image === undefined ? null : (
        <Image
          src={image.url}
          // The picture is the answer where there are no words, and decoration where the card says
          // the same in text.
          alt={label === undefined ? (image.alt?.[locale] ?? pictureLabel) : ""}
          width={IMAGE_PX}
          height={IMAGE_PX}
          className={cn(
            "object-contain",
            shape === "picture"
              ? "min-h-0 flex-1"
              : "size-16 roomy:size-24 short:size-12",
          )}
        />
      )}

      {label === undefined ? null : (
        // 18px floor on a kid surface (design.md §3.2); the words are the answer, so the larger end
        // of the scale.
        <CardLabel
          label={label}
          size="option"
          className={cn(
            "min-w-0 font-display",
            shape === "picture"
              ? "text-lg roomy:text-2xl"
              : label.length <= SHORT_ANSWER_CHARS
                ? "text-4xl roomy:text-6xl short:text-3xl"
                : "text-3xl roomy:text-4xl short:text-2xl",
            "leading-tight",
          )}
        />
      )}

      {state === "correct" ? (
        <>
          <StatusMark tone="done" />
          <span className="sr-only">{correctLabel}</span>
        </>
      ) : null}

      {isTried ? <span className="sr-only">{triedLabel}</span> : null}
    </button>
  );
}
