export interface TextPart {
  text: string;
  isKey: boolean;
}

const MARKED = /\*([^*]+)\*/u;
/** "Which one goes with this: 38?" — what follows the last colon is what is asked about. */
const AFTER_COLON = /^(.*[:：]\s*)([^:：]+?)(\s*[?？.।]?\s*)$/su;
/**
 * A letter standing alone, "Which word starts with E?". Never "I", an "A" before an English word, or the Bangla words
 * ও (and) and এ (this).
 */
const LONE_LETTER =
  /(?<![\p{L}\p{M}\p{N}'’.-])(?:[B-HJ-Z]|A(?!\s+[A-Za-z])|(?![ওএ])[অ-হ])(?![\p{L}\p{M}\p{N}'’-])/u;

/** Splits on the author's `*marks*`; a text with none is one plain part. */
export function splitMarkedText(text: string): TextPart[] {
  return text
    .split(new RegExp(MARKED, "gu"))
    .map((part, index) => ({ text: part, isKey: index % 2 === 1 }))
    .filter((part) => part.text !== "");
}

/** As `splitMarkedText`, for a question or instruction: one with no marks has its key part found where that is certain. */
export function splitKeyText(text: string): TextPart[] {
  if (MARKED.test(text)) return splitMarkedText(text);

  const [, before, key, after] = AFTER_COLON.exec(text) ?? [];
  if (key !== undefined) return toParts(before ?? "", key, after ?? "");

  const letter = LONE_LETTER.exec(text);
  if (letter === null) return [{ text, isKey: false }];
  return toParts(
    text.slice(0, letter.index),
    letter[0],
    text.slice(letter.index + letter[0].length),
  );
}

function toParts(before: string, key: string, after: string): TextPart[] {
  return [
    { text: before, isKey: false },
    { text: key, isKey: true },
    { text: after, isKey: false },
  ].filter((part) => part.text !== "");
}
