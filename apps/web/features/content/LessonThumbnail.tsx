import type {
  LessonThumbnail as LessonThumbnailData,
  Locale,
} from "@kidlearn/types";
import { Sparkles } from "lucide-react";
import Image from "next/image";
import { Diagram } from "@/features/lesson/explainer/diagrams/Diagram";

const IMAGE_PX = 240;

export interface LessonThumbnailProps {
  /** `undefined` while the web app is live ahead of the API. */
  thumbnail: LessonThumbnailData | null | undefined;
  mascotUrl?: string;
  locale: Locale;
  /** Diagrams animate once on mount, so a new value plays the drawing again. */
  replay: number;
}

/** Decorative: the tile's title says what the lesson is, so nothing in here is announced. */
export function LessonThumbnail({
  thumbnail,
  mascotUrl,
  locale,
  replay,
}: LessonThumbnailProps) {
  if (thumbnail?.kind === "diagram") {
    return (
      <span
        aria-hidden="true"
        className="flex size-full items-center justify-center bg-muted p-2 [&>svg]:max-h-full"
      >
        <Diagram key={replay} spec={thumbnail.diagram} locale={locale} />
      </span>
    );
  }

  const imageUrl = thumbnail?.image.url ?? mascotUrl;
  return (
    <span
      aria-hidden="true"
      className="flex size-full items-center justify-center bg-muted p-2"
    >
      {imageUrl === undefined ? (
        <Sparkles className="size-12" />
      ) : (
        <Image
          src={imageUrl}
          alt=""
          width={IMAGE_PX}
          height={IMAGE_PX}
          className="size-full object-contain transition-transform group-hover:scale-105"
        />
      )}
    </span>
  );
}
