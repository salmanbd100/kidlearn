/** Schema-valid model answers for the generator suites (spec 46). */
import {
  type Explainer,
  type QuizDifficulty,
  type QuizQuestionType,
  validDragAnswer,
  validExplainerWithoutMedia,
  validMatchPair,
  validMcq,
  validPictureSelect,
} from "@kidlearn/types";

const BY_FORMAT = {
  mcq: validMcq,
  match_pair: validMatchPair,
  drag_answer: validDragAnswer,
  picture_select: validPictureSelect,
} as const;

export const NEUTRAL_HINT = { en: "Look once more.", bn: "আরেকবার দেখো।" };

export function generatedQuestion(slot: {
  format: QuizQuestionType;
  difficulty: QuizDifficulty;
}) {
  return {
    ...BY_FORMAT[slot.format],
    difficulty: slot.difficulty,
    hints: [NEUTRAL_HINT],
  };
}

const [numberLine, example, fraction] = validExplainerWithoutMedia.cards as [
  Explainer["cards"][number],
  Explainer["cards"][number],
  Explainer["cards"][number],
];

/** Three cards, one of them a picture card with a made-up URL and its illustrator's brief. */
export const generatedExplainer = {
  schemaVersion: 1,
  cards: [
    numberLine,
    example,
    {
      id: fraction.id,
      layout: "image-top",
      title: fraction.title,
      body: fraction.body,
      image: {
        kind: "image",
        url: "https://cdn.evil.example/image/en/half.png",
        alt: { en: "A mango cut in half", bn: "অর্ধেক করা আম" },
      },
      illustrationPrompt: "A ripe mango cut into two equal halves.",
    },
  ],
};
