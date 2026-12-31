import { EMOJI } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import { PICTURE_EMOJI } from "./match-picture";

/** One leading emoji, then the words. A row of them ("🍎🍎🍎") is a count to read, so it stays text. */
const LEADING_EMOJI = new RegExp(`^(${EMOJI})(?!\\s*${EMOJI})\\s*(.*)$`, "su");

export function splitLeadingEmoji(label: string): {
  emoji: string | undefined;
  words: string;
} {
  const match = LEADING_EMOJI.exec(label.trim());
  return match === null
    ? { emoji: undefined, words: label }
    : { emoji: match[1], words: match[2] ?? "" };
}

// Laid out by the emoji font's own metrics: on a text font's baseline an emoji this big sits high in its card.
export const EMOJI_BASE =
  "leading-none font-[family-name:'Apple_Color_Emoji','Segoe_UI_Emoji','Noto_Color_Emoji',sans-serif]";

const emojiVariants = cva(EMOJI_BASE, {
  variants: {
    size: { tile: "", match: "", option: "", placed: "" },
    isAlone: { true: "", false: "" },
  },
  // Beside words, the size a card's image has; alone, the emoji is the whole card.
  compoundVariants: [
    { size: "tile", isAlone: false, className: "text-3xl roomy:text-5xl" },
    { size: "tile", isAlone: true, className: "text-5xl roomy:text-7xl" },
    {
      size: "match",
      isAlone: false,
      className: "text-3xl roomy:text-5xl roomy:landscape:text-7xl",
    },
    {
      size: "match",
      isAlone: true,
      className: "text-5xl roomy:text-7xl roomy:landscape:text-8xl",
    },
    {
      size: "option",
      isAlone: false,
      className: "text-5xl roomy:text-8xl short:text-3xl",
    },
    {
      size: "option",
      isAlone: true,
      className: "text-6xl roomy:text-8xl short:text-4xl",
    },
    { size: "placed", isAlone: false, className: "text-2xl" },
    { size: "placed", isAlone: true, className: "text-4xl" },
  ],
});

interface CardLabelProps {
  label: string;
  size: NonNullable<VariantProps<typeof emojiVariants>["size"]>;
  /** On a board where other cards have pictures, so the emoji keeps up with their size. */
  isBesidePictures?: boolean;
  /** Styles the words; the emoji's size comes from `size`. */
  className: string;
}

/** A card's text, with a leading emoji drawn as its picture. Lays out in the card's own flex container. */
export function CardLabel({
  label,
  size,
  isBesidePictures = false,
  className,
}: CardLabelProps) {
  const { emoji, words } = splitLeadingEmoji(label);
  if (emoji === undefined) return <span className={className}>{label}</span>;

  const isAlone = words === "";
  return (
    <>
      {/* Hidden beside words, which already say it; alone, it is the card's only name. */}
      <span
        aria-hidden={isAlone ? undefined : true}
        className={cn(
          emojiVariants({ size, isAlone }),
          isBesidePictures && PICTURE_EMOJI,
        )}
      >
        {emoji}
      </span>
      {isAlone ? null : <span className={className}>{words}</span>}
    </>
  );
}
