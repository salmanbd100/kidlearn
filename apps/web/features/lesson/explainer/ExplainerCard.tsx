"use client";

import { LESSON_NAMESPACE } from "@kidlearn/i18n";
import {
  type ExplainerCard as ExplainerCardData,
  type Locale,
  readPictureList,
} from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import Image from "next/image";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { EMOJI_BASE } from "@/shared/components/kid/CardLabel";
import { KeyText } from "@/shared/components/kid/KeyText";
import { NarratedText } from "@/shared/components/kid/NarratedText";
import { Diagram } from "./diagrams/Diagram";
import { PictureList } from "./PictureList";

const IMAGE_PX = 640;

// Visual over text in portrait below `md`, and always side by side on a sideways phone; `image-left` goes side by side from `md` or in landscape, and a diagram
// goes side by side in landscape, where stacked it would push Next off a phone's short screen (design.md
// "Explainer card"). The text column reserves room to grow, so a longer Bangla body never overlaps the picture.
const cardVariants = cva(
  "flex w-full flex-col items-center justify-center gap-5 rounded-xl border-2 border-border bg-card p-4 text-center text-card-foreground shadow-md sm:gap-6 sm:p-8 short:gap-4 short:p-3",
  {
    variants: {
      layout: {
        "image-left": "md:flex-row landscape:flex-row",
        "image-top": "short:flex-row",
        diagram: "landscape:flex-row",
        example: "short:flex-row",
      },
    },
  },
);

const visualVariants = cva("flex w-full items-center justify-center", {
  variants: {
    layout: {
      "image-left": "md:w-1/2 landscape:w-1/2",
      "image-top": "short:w-2/5",
      diagram: "landscape:w-1/2",
      example: "short:w-2/5",
    },
  },
});

const titleVariants = cva("font-display text-foreground outline-none", {
  variants: {
    // With no picture to share the card with, the words are the card, and fill it.
    isWordsOnly: {
      true: "text-4xl leading-tight roomy:text-6xl short:text-3xl",
      false: "text-3xl leading-tight sm:text-4xl short:text-2xl",
    },
  },
});

// Takes the free width only beside a picture; under one it hugs its words, so picture and words stay together.
const textVariants = cva(
  "flex w-full flex-col items-center gap-3 short:flex-1",
  {
    variants: {
      layout: {
        "image-left": "md:flex-1 landscape:flex-1",
        "image-top": "",
        diagram: "landscape:flex-1",
        example: "",
      },
    },
  },
);

export interface ExplainerCardProps {
  card: ExplainerCardData;
  locale: Locale;
  /** Milliseconds into this card's narration while it plays; absent when nothing is being read, so no word is lit. */
  elapsedMs?: number;
  titleRef?: Ref<HTMLHeadingElement>;
  /** The read-aloud control, which the step owns so it sits in the thumb zone. */
  actions?: ReactNode;
}

/** One card, as the child sees it — also the CMS preview, which mounts this same component (FR-CMS-05). */
export function ExplainerCard({
  card,
  locale,
  elapsedMs,
  titleRef,
  actions,
}: ExplainerCardProps) {
  const { t } = useTranslation(LESSON_NAMESPACE);
  const timings =
    elapsedMs === undefined
      ? null
      : (card.narration?.[locale]?.timings ?? null);

  const visual =
    card.diagram !== undefined ? (
      <Diagram spec={card.diagram} locale={locale} />
    ) : card.image !== undefined ? (
      <Image
        src={card.image.url}
        alt={card.image.alt?.[locale] ?? ""}
        width={IMAGE_PX}
        height={IMAGE_PX}
        sizes="(min-width: 768px) 50vw, 100vw"
        className="h-auto max-h-[32dvh] w-auto max-w-full rounded-lg sm:max-h-[42dvh] short:max-h-[50dvh] object-contain"
      />
    ) : card.emoji !== undefined ? (
      <span
        aria-hidden="true"
        className={cn(EMOJI_BASE, "text-8xl roomy:text-9xl short:text-7xl")}
      >
        {card.emoji}
      </span>
    ) : null;

  const items =
    visual === null
      ? readPictureList(card.body[locale], card.listImages !== undefined)
      : undefined;
  const isWordsOnly = visual === null && items === undefined;

  return (
    <article
      data-card={card.id}
      data-layout={card.layout}
      className={cn(cardVariants({ layout: card.layout }))}
    >
      {visual === null ? null : (
        <div className={cn(visualVariants({ layout: card.layout }))}>
          {visual}
        </div>
      )}

      <div
        className={cn(
          textVariants({ layout: card.layout }),
          visual === null && "gap-5 roomy:gap-8 short:gap-3",
        )}
      >
        <h2
          ref={titleRef}
          tabIndex={-1}
          className={cn(titleVariants({ isWordsOnly }))}
        >
          <KeyText text={card.title[locale]} />
        </h2>
        {items === undefined ? (
          <NarratedText
            size={isWordsOnly ? "wordsOnly" : "card"}
            text={card.body[locale]}
            timings={timings}
            elapsedMs={elapsedMs}
          />
        ) : (
          <PictureList
            items={items}
            images={card.listImages}
            timings={timings}
            elapsedMs={elapsedMs}
          />
        )}
        {card.keyTerm === undefined ? null : (
          <p className="flex flex-wrap items-center justify-center gap-2">
            <span className="font-body text-lg text-muted-foreground">
              {t("explain.keyTerm")}
            </span>
            <span
              data-testid="key-term"
              className="rounded-pill border-2 border-foreground bg-accent px-3 py-1 font-display text-lg text-foreground"
            >
              {card.keyTerm[locale]}
            </span>
          </p>
        )}
        {actions}
      </div>
    </article>
  );
}
