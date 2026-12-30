import { splitLeadingEmoji } from "@/shared/components/kid/CardLabel";

/** A number or a letter: up to this many characters, three answers fit side by side on the narrowest phone. */
const SHORT_ANSWER_CHARS = 3;
/** "Yellow": still fits a match card at the larger size. */
const WORD_CHARS = 7;

export type LabelSize = "short" | "word" | "long";

/**
 * One size for a whole set of answers, from its longest label. Sized card by card, "Red" would stand out beside
 * "Yellow" and look like the answer.
 */
export function labelSizeOf(
  labels: readonly (string | undefined)[],
): LabelSize {
  const parts = labels.map((label) => splitLeadingEmoji(label ?? ""));
  if (parts.some(({ emoji, words }) => emoji !== undefined && words !== "")) {
    return "long";
  }
  const longest = Math.max(0, ...parts.map(({ words }) => words.length));
  if (longest <= SHORT_ANSWER_CHARS) return "short";
  return longest <= WORD_CHARS ? "word" : "long";
}
