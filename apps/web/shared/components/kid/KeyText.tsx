import { splitKeyText, splitMarkedText } from "@kidlearn/types";

export interface KeyTextProps {
  text: string;
  /** A question or an instruction, whose key part is found even when the author marked none. */
  isQuestion?: boolean;
}

/** Text with its key letter or word on a sunshine chip, so a child sees at once what it is about. */
export function KeyText({ text, isQuestion = false }: KeyTextProps) {
  const parts = isQuestion ? splitKeyText(text) : splitMarkedText(text);
  return parts.map((part, index) =>
    part.isKey ? (
      <mark
        // biome-ignore lint/suspicious/noArrayIndexKey: parts of one text, told apart only by place.
        key={index}
        // Bigger as well as coloured, so it does not rest on colour (design.md §2.3).
        className="mx-1 inline-block rounded-md border-2 border-foreground bg-accent px-[0.4em] text-[1.25em] text-accent-foreground leading-tight"
      >
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  );
}
