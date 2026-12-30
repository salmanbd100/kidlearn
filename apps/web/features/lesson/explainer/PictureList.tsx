import type {
  ImageAssetRef,
  NarrationTimings,
  PictureListItem,
} from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import Image from "next/image";
import { EMOJI_BASE } from "@/shared/components/kid/CardLabel";
import { activeSpanIndex } from "@/shared/components/kid/NarratedText";
import { pairCardClass } from "@/shared/components/kid/pair-colours";

const IMAGE_PX = 192;

export interface PictureListProps {
  items: PictureListItem[];
  /** One for each item with no emoji, in order. */
  images?: ImageAssetRef[];
  timings: NarrationTimings | null;
  elapsedMs?: number;
}

// Laid out by the card's own width, so the CMS preview matches a phone. Up to three things are rows when narrow,
// the picture beside its word; more go two across, or the last would fall below the screen.
const COLUMNS = [
  "mx-auto max-w-sm",
  "@lg:grid-cols-2",
  "@lg:grid-cols-3",
  "grid-cols-2 short:grid-cols-4",
  "grid-cols-2 @lg:grid-cols-3",
  "grid-cols-2 @lg:grid-cols-3",
];

const tileVariants = cva(
  "flex min-w-0 items-center rounded-lg border-2 text-foreground in-[.high-contrast]:border-border in-[.high-contrast]:bg-card short:gap-1 short:p-2",
  {
    variants: {
      isRow: {
        true: "gap-3 px-3 py-2 @lg:flex-col @lg:justify-start @lg:py-5",
        false: "flex-col gap-2 p-3 @lg:gap-3 @lg:py-5",
      },
      // A ring, not only a tint: the tiles are already different colours (design.md §2.3).
      isActive: { true: "ring-4 ring-foreground", false: "" },
    },
  },
);

/** The things a card teaches, each a large picture with its word on its own coloured tile. */
export function PictureList({
  items,
  images = [],
  timings,
  elapsedMs = 0,
}: PictureListProps) {
  const spokenAt =
    timings?.spans[activeSpanIndex(timings, elapsedMs)]?.start ?? -1;
  const drawn = [...images];
  const pictures = items.map((item) =>
    item.emoji === undefined ? drawn.shift() : undefined,
  );
  const isRow = items.length <= 3;
  // Words under a name need the width and height that a lone word leaves for size.
  const hasDetail = items.some((item) => item.detail !== undefined);

  return (
    <div className="@container w-full">
      <ul
        className={cn(
          "grid w-full gap-3 @lg:gap-4 short:gap-2",
          COLUMNS[items.length - 1],
        )}
      >
        {items.map((item, index) => {
          const isActive = spokenAt >= item.start && spokenAt < item.end;
          const picture = pictures[index];
          return (
            <li
              key={item.start}
              data-active={isActive || undefined}
              className={cn(
                tileVariants({ isRow, isActive }),
                pairCardClass(index),
                item.emoji === undefined &&
                  picture === undefined &&
                  "@lg:justify-center",
              )}
            >
              {item.letter === undefined ? null : (
                <span className="min-w-12 text-center font-display text-5xl leading-none @xl:text-6xl short:text-3xl">
                  {item.letter}
                </span>
              )}
              {picture === undefined ? null : (
                <Image
                  src={picture.url}
                  // Its name is right beside it, as for an emoji.
                  alt=""
                  width={IMAGE_PX}
                  height={IMAGE_PX}
                  className={cn(
                    "shrink-0 rounded-md object-contain",
                    hasDetail ? "size-12 @lg:size-15" : "size-15",
                    "@xl:size-24 short:size-12",
                  )}
                />
              )}
              {item.emoji === undefined ? null : (
                // Its name is right beside it, so a screen reader would hear it twice.
                <span
                  aria-hidden="true"
                  className={cn(
                    EMOJI_BASE,
                    hasDetail ? "text-5xl @lg:text-6xl" : "text-6xl",
                    "@xl:text-8xl short:text-5xl leading-none",
                  )}
                >
                  {item.emoji}
                </span>
              )}
              <span
                className={cn(
                  "flex min-w-0 flex-col wrap-break-word",
                  isRow
                    ? "text-left @lg:items-center @lg:text-center"
                    : "items-center text-center",
                )}
              >
                <span
                  className={cn(
                    "font-display",
                    hasDetail
                      ? "text-xl @lg:text-2xl @xl:text-3xl"
                      : "text-3xl @xl:text-4xl",
                    // After the sizes: `cn` drops a line height that comes before one.
                    "leading-tight short:text-xl",
                  )}
                >
                  {item.name}
                </span>
                {item.detail === undefined ? null : (
                  <span className="font-body text-lg leading-snug @xl:text-xl short:text-lg">
                    {item.detail}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
