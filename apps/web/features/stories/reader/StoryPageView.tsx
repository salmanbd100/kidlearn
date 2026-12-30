"use client";

import type { StoryPageResponse } from "@kidlearn/types";
import { useIsMotionReduced } from "@kidlearn/ui";
import { BookOpen } from "lucide-react";
import Image from "next/image";
import { useEffect } from "react";
import { NarratedText } from "@/shared/components/kid/NarratedText";
import { canMove, toStillPicture } from "./story-picture";

const ILLUSTRATION_PX = 720;

export interface StoryPageViewProps {
  page: StoryPageResponse;
  /** The next page's picture, fetched early: a moving one is about 400 KB. */
  nextIllustrationUrl?: string | null;
  /** Milliseconds into this page's narration, for the follow-along highlight. */
  elapsedMs: number;
}

export function StoryPageView({
  page,
  nextIllustrationUrl = null,
  elapsedMs,
}: StoryPageViewProps) {
  const isMotionReduced = useIsMotionReduced();
  const illustrationUrl =
    page.illustrationUrl !== null && isMotionReduced
      ? toStillPicture(page.illustrationUrl)
      : page.illustrationUrl;

  useEffect(() => {
    if (nextIllustrationUrl === null || !canMove(nextIllustrationUrl)) return;
    const image = new window.Image();
    image.fetchPriority = "low";
    image.src = isMotionReduced
      ? toStillPicture(nextIllustrationUrl)
      : nextIllustrationUrl;
  }, [nextIllustrationUrl, isMotionReduced]);

  return (
    <div
      data-testid="story-page"
      data-page-number={page.pageNumber}
      className="grid flex-1 grid-cols-1 content-center items-center gap-4 landscape:grid-cols-2 landscape:gap-8"
    >
      {illustrationUrl === null ? (
        <div className="flex items-center justify-center rounded-xl bg-muted p-8 landscape:h-full">
          <BookOpen
            aria-hidden="true"
            className="size-16 text-muted-foreground"
          />
        </div>
      ) : (
        <Image
          // `alt=""`: the sentence beside it is read aloud in full; describing the picture again would announce the page twice.
          alt=""
          src={illustrationUrl}
          unoptimized={canMove(illustrationUrl)}
          width={ILLUSTRATION_PX}
          height={ILLUSTRATION_PX}
          priority
          className="mx-auto h-auto max-h-[45dvh] w-auto max-w-full rounded-xl object-contain landscape:max-h-[70dvh] short:max-h-[55dvh]"
        />
      )}

      <NarratedText
        text={page.text}
        timings={page.narrationTimings}
        elapsedMs={elapsedMs}
      />
    </div>
  );
}
