const PICTOGRAPH = String.raw`\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*`;
/** One whole emoji: a flag, or a pictograph with its skin tone and joined parts. Use with the `u` flag. */
export const EMOJI = String.raw`(?:\p{Regional_Indicator}{2}|${PICTOGRAPH}(?:\u200D${PICTOGRAPH})*)`;

export const PICTURE_LIST_MAX = 6;
/** "A" and "sh" are what the item teaches, so they are drawn large; "Circle" is a name. */
const LETTER_MAX = 2;

export interface PictureListItem {
  letter?: string;
  /** Absent when the thing has none: its picture is then the next of the card's `listImages`. */
  emoji?: string;
  name: string;
  detail?: string;
  /** Where the item sits in the body, so narration can light it. */
  start: number;
  end: number;
}

const SENTENCE = /\S.*?(?:[.।!?](?=\s|$)|$)/gsu;
const ITEM = new RegExp(
  `^(?:([^:：]+)[:：]\\s*)?(${EMOJI})\\s*([^:：]*)(?:[:：]\\s*(.+))?$`,
  "su",
);
const BARE_ITEM = /^([^:：]+)[:：]\s*(.+)$/su;
const ANY_EMOJI = new RegExp(EMOJI, "u");

/**
 * Reads a card body that is a list of pictured things: "A: 🍎 Apple. B: ⚽ Ball." or "🐦 Bird: nest."
 * `undefined` for ordinary prose, and for a list too long to draw large. Words with no emoji at all are a list only
 * when the card brings its own pictures.
 */
export function readPictureList(
  body: string,
  hasImages = false,
): PictureListItem[] | undefined {
  if (!hasImages && !ANY_EMOJI.test(body)) return undefined;
  const items: PictureListItem[] = [];
  for (const match of body.matchAll(SENTENCE)) {
    const item = readItem(match[0].replace(/[.।!?]$/u, "").trim());
    if (item === undefined) return undefined;
    items.push({
      ...item,
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return items.length <= PICTURE_LIST_MAX ? items : undefined;
}

function readItem(
  text: string,
): Omit<PictureListItem, "start" | "end"> | undefined {
  const [, before, emoji, after = "", detail] = ITEM.exec(text) ?? [];
  if (emoji === undefined) {
    const [, name, rest] = BARE_ITEM.exec(text) ?? [];
    return name === undefined || ANY_EMOJI.test(text)
      ? undefined
      : { name: name.trim(), detail: rest };
  }

  const word = after.trim();
  // A second emoji would be left at the size of a letter.
  if (ANY_EMOJI.test(`${before ?? ""}${word}${detail ?? ""}`)) return undefined;
  if (before === undefined) {
    return word === "" ? undefined : { emoji, name: word, detail };
  }
  if (detail !== undefined) return undefined;
  if (word === "") return { emoji, name: before.trim() };
  return [...before.trim()].length <= LETTER_MAX
    ? { letter: before.trim(), emoji, name: word }
    : { emoji, name: before.trim(), detail: word };
}
