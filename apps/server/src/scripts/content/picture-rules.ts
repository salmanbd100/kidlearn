import type { QuizQuestionDefinition } from "@kidlearn/types";
import { LOCALES } from "@kidlearn/types";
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

/** The groups of a sum are counted by the child, so both languages must draw the same ones. */
function findPromptMismatch(definition: Definition, path: string): string[] {
  if (!("prompt" in definition)) return [];
  const { en, bn } = definition.prompt;
  const drawn = (text: string) => (text.match(EMOJI) ?? []).join("");
  return drawn(en) === drawn(bn)
    ? []
    : [`${path}.prompt: the emoji differ between English and Bangla`];
}
