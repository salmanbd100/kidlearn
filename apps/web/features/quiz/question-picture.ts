import { EMOJI } from "@/shared/components/kid/CardLabel";

const ANY_EMOJI = new RegExp(EMOJI, "gu");

/** "The question: 🚪 Door" — the emoji opens the prompt or follows its colon, and its name comes after it. */
const PICTURE_PROMPT = new RegExp(`^(|.*[:：])\\s*(${EMOJI})\\s*(.*)$`, "su");

const GROUP = `(?:${EMOJI}\\s*)+`;
/** "How many now: 🐦🐦 + 🐦🐦🐦?" — groups of things to count, and nothing after them. */
const COUNT_PROMPT = new RegExp(
  `^(|.*[:：])\\s*(${GROUP}(?:\\+\\s*${GROUP})*)(\\??)$`,
  "su",
);

export interface PromptParts {
  question: string;
  /** What the question is about, to be drawn large. */
  picture?: { emoji: string; name: string };
  /** Things to count, one list for each group that is joined to the others. */
  groups?: string[][];
}

/** Lifts what a prompt asks about out of its text: one named thing, or groups of things to count. */
export function splitPromptPicture(prompt: string): PromptParts {
  const text = prompt.trim();
  const emojiCount = text.match(ANY_EMOJI)?.length ?? 0;

  if (emojiCount > 1) {
    const [, question, groups, mark] = COUNT_PROMPT.exec(text) ?? [];
    if (question === undefined || groups === undefined) {
      return { question: prompt };
    }
    return {
      question: mark === "?" ? askWith(question) : question,
      groups: groups.split("+").map((group) => group.match(ANY_EMOJI) ?? []),
    };
  }

  const [, question, emoji, name] = PICTURE_PROMPT.exec(text) ?? [];
  if (question === undefined || emoji === undefined || name === undefined) {
    return { question: prompt };
  }
  return name.endsWith("?") && question !== ""
    ? {
        question: askWith(question),
        picture: { emoji, name: name.slice(0, -1).trimEnd() },
      }
    : { question, picture: { emoji, name } };
}

/** "What is it made of: 🔑 Key?" asks with its first half, so the mark goes back there. */
function askWith(question: string): string {
  return question === "" ? "" : `${question.slice(0, -1).trimEnd()}?`;
}
