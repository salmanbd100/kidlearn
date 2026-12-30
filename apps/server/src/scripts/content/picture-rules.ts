import type { QuizQuestionDefinition } from "@kidlearn/types";
import {
  LOCALES,
  LocalizedTextSchema,
  readLessonPicture,
  readPictureList,
  splitMarkedText,
} from "@kidlearn/types";
import type { LessonDraft } from "./draft-schema.js";

type Definition = QuizQuestionDefinition | LessonDraft["activity"];

interface Card {
  text?: Record<"en" | "bn", string>;
  label?: Record<"en" | "bn", string>;
  image?: unknown;
}

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}/gu;
const CARD_SETS = [
  "options",
  "leftColumn",
  "rightColumn",
  "leftSet",
  "rightSet",
  "items",
  "targets",
];

/**
 * A card with only words beside cards with pictures looks broken, and a child who cannot read yet cannot use it.
 * So the cards of one set all have a picture, or none does.
 */
export function findPictureProblems(
  definition: Definition,
  path: string,
): string[] {
  return [
    ...findMixedSets(definition, path),
    ...findPromptMismatch(definition, path),
  ];
}

function findMixedSets(definition: Definition, path: string): string[] {
  const sets = Object.entries(definition).filter(
    // The schemas have already parsed these: every member under one of these keys is a list of cards.
    (entry): entry is [string, Card[]] => CARD_SETS.includes(entry[0]),
  );
  return sets.flatMap(([key, cards]) =>
    LOCALES.flatMap((locale) => {
      const wordsOf = (card: Card) => (card.text ?? card.label)?.[locale] ?? "";
      const bare = cards.filter(
        (card) =>
          card.image === undefined && wordsOf(card).search(EMOJI) === -1,
      );
      if (bare.length === 0 || bare.length === cards.length) return [];
      const names = bare.map((card) => `"${wordsOf(card)}"`).join(", ");
      return [
        `${path}.${key}: no picture on ${names} (${locale}), but other cards here have one — give every card a picture, or none`,
      ];
    }),
  );
}

/**
 * The app draws a card's emoji large only when the body is a list of pictured things. Anywhere else it is as small
 * as a letter, and a child cannot make it out.
 */
export function findCardPictureProblems(
  cards: LessonDraft["explainer"]["cards"],
): string[] {
  return cards.flatMap((card, index) => {
    const path = `explainer.cards.${index}.body`;
    const drawn = (text: string) => (text.match(EMOJI) ?? []).join("");
    if (drawn(card.body.en) !== drawn(card.body.bn)) {
      return [`${path}: the emoji differ between English and Bangla`];
    }
    if (drawn(card.body.en) === "") return [];
    if (
      card.image !== undefined ||
      card.diagram !== undefined ||
      card.emoji !== undefined
    ) {
      return [
        `${path}: this card already has a picture, so an emoji in its words would be tiny — take it out`,
      ];
    }
    return LOCALES.flatMap((locale) => {
      const items = readPictureList(card.body[locale]);
      if (items === undefined) {
        return [
          `${path}.${locale}: an emoji inside a sentence is too small to see — write a list of at most 6, one emoji each, such as "A: 🍎 Apple. B: ⚽ Ball."`,
        ];
      }
      // The schema has already matched each drawing to a thing with no emoji.
      if (card.listImages !== undefined) return [];
      const bare = items.filter((item) => item.emoji === undefined);
      if (bare.length === 0) return [];
      const names = bare.map((item) => `"${item.name}"`).join(", ");
      return [
        `${path}.${locale}: no picture on ${names}, but other things here have one — draw it and add it to "listImages", or choose a thing that has an emoji`,
      ];
    });
  });
}

/** The subject screen draws a lesson's first card picture on its tile; a lesson with none has a blank tile. */
export function findThumbnailProblems(
  cards: LessonDraft["explainer"]["cards"],
): string[] {
  return readLessonPicture(cards) === undefined
    ? [
        'explainer.cards: no card has a picture, so the lesson\'s tile would be blank — add an "emoji" to the first card, or an image or diagram to any card',
      ]
    : [];
}

/** The groups of a sum are counted by the child, so both languages must draw the same ones. */
function findPromptMismatch(definition: Definition, path: string): string[] {
  if (!("prompt" in definition)) return [];
  const { en, bn } = definition.prompt;
  const drawn = (text: string) => (text.match(EMOJI) ?? []).join("");
  return drawn(en) === drawn(bn)
    ? []
    : [`${path}.prompt: the emoji differ between English and Bangla`];
}

/**
 * `*marks*` draw a key letter or word large. They mean that only in a question, an instruction and a card's own words;
 * anywhere else the child would see the stars.
 */
export function findMarkProblems(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      findMarkProblems(item, join(path, String(index))),
    );
  }
  if (typeof value === "string") {
    return value.includes("*")
      ? [`${path}: *marks* are not drawn here — take the stars out`]
      : [];
  }
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const at = join(path, key);
    if (!MARKABLE.test(at)) return findMarkProblems(child, at);
    const text = LocalizedTextSchema.safeParse(child);
    if (!text.success) return [];
    const { en, bn } = text.data;
    if (at.endsWith(".body") && readPictureList(en) !== undefined) {
      return findMarkProblems(Object.values(child ?? {}).join(""), at);
    }
    const counts = [en, bn].map(
      (one) => splitMarkedText(one).filter((part) => part.isKey).length,
    );
    const isUnclosed = [en, bn].some((one) =>
      splitMarkedText(one).some((part) => part.text.includes("*")),
    );
    if (isUnclosed) return [`${at}: a *mark* is not closed`];
    return counts[0] === counts[1]
      ? []
      : [`${at}: English and Bangla must mark the same words`];
  });
}

const MARKABLE =
  /^(?:quiz\.\d+\.prompt|activity\.instruction|explainer\.cards\.\d+\.(?:title|body))$/;

function join(path: string, key: string): string {
  return path === "" ? key : `${path}.${key}`;
}
