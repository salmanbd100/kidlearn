import { splitKeyText, splitMarkedText } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";

export interface KeyTextProps {
  text: string;
  /** A question or an instruction, whose key part is found even when the author marked none. */
  isQuestion?: boolean;
}

// Letters and signs that rise above the Bangla headline; `র্` before a letter is the reph, drawn on top.
const RISES = /[িীৈৌঁইঈউঊঐঔটঠ]|র্[ক-হ]/;
const HANGS_LOW = /[ুূৃ]/;
// ড় and ঢ় are written as one character or two.
const HANGS = /[gjpqyQ\u09DC\u09DD]|[ডঢ]\u09BC/;

/**
 * The room that puts the letters in the middle of the chip. A line box is centred on the font, not on the word: "পানিতে"
 * touched the top edge and "কুকুর" the bottom one.
 */
function chipPadding(text: string): string {
  return cn(
    RISES.test(text) ? "pt-[0.4em]" : "pt-[0.1em]",
    HANGS_LOW.test(text)
      ? "pb-[0.35em]"
      : HANGS.test(text)
        ? "pb-[0.18em]"
        : "pb-0",
  );
}

const LEADING_PUNCTUATION = /^[.,!?;:।…'"’”)\]]+/u;

/** Text with its key letter or word on a sunshine chip, so a child sees at once what it is about. */
export function KeyText({ text, isQuestion = false }: KeyTextProps) {
  const parts = isQuestion ? splitKeyText(text) : splitMarkedText(text);
  return parts.map((part, index) => {
    if (!part.isKey) {
      return parts[index - 1]?.isKey
        ? part.text.replace(LEADING_PUNCTUATION, "")
        : part.text;
    }

    const punctuation = LEADING_PUNCTUATION.exec(
      parts[index + 1]?.text ?? "",
    )?.[0];
    const chip = (
      <mark
        // biome-ignore lint/suspicious/noArrayIndexKey: parts of one text, told apart only by place.
        key={index}
        // Bigger as well as coloured, so it does not rest on colour (design.md §2.3).
        className={cn(
          "mx-1 inline-block rounded-md border-2 border-foreground bg-accent px-[0.4em] text-[1.25em] text-accent-foreground leading-tight",
          chipPadding(part.text),
          // Leaves the punctuation its place beside a key part as long as the line.
          punctuation !== undefined &&
            "min-w-min max-w-[calc(100%-1em)] whitespace-normal",
        )}
      >
        {part.text}
      </mark>
    );
    if (punctuation === undefined) return chip;

    // A line may break after an inline block, which left the full stop alone on the next one.
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts of one text, told apart only by place.
      <span key={index} className="whitespace-nowrap">
        {chip}
        {punctuation}
      </span>
    );
  });
}
