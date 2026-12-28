"use client";

import type { StoryPageResponse } from "@kidlearn/types";
import { BookOpen } from "lucide-react";
import Image from "next/image";
import { NarratedText } from "@/shared/components/kid/NarratedText";

const ILLUSTRATION_PX = 720;

export interface StoryPageViewProps {
  page: StoryPageResponse;
  /** Milliseconds into this page's narration, for the follow-along highlight. */
  elapsedMs: number;
}

export function StoryPageView({ page, elapsedMs }: StoryPageViewProps) {
  return (
    <div
      data-testid="story-page"
      data-page-number={page.pageNumber}
      className="grid flex-1 grid-cols-1 content-center items-center gap-4 landscape:grid-cols-2 landscape:gap-8"
    >
      {page.illustrationUrl === null ? (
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
          src={page.illustrationUrl}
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
