import type {
  LessonThumbnail as LessonThumbnailData,
  Locale,
} from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { Sparkles } from "lucide-react";
import Image from "next/image";
import { Diagram } from "@/features/lesson/explainer/diagrams/Diagram";
import { EMOJI_BASE } from "@/shared/components/kid/CardLabel";

const IMAGE_PX = 240;

export interface LessonThumbnailProps {
  /** `undefined` while the web app is live ahead of the API. */
  thumbnail: LessonThumbnailData | null | undefined;
  /** The lesson's picture when it has no drawn one. `undefined` as above. */
  emoji: string | null | undefined;
  mascotUrl?: string;
  locale: Locale;
  /** Diagrams animate once on mount, so a new value plays the drawing again. */
  replay: number;
}

/** Decorative: the tile's title says what the lesson is, so nothing in here is announced. */
export function LessonThumbnail({
  thumbnail,
  emoji,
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

  if (!thumbnail && emoji) {
    return (
      <span
        aria-hidden="true"
        className="@container flex size-full items-center justify-center bg-muted"
      >
        <span
          className={cn(
            EMOJI_BASE,
            "text-[50cqi] transition-transform group-hover:scale-105",
          )}
        >
          {emoji}
        </span>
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
