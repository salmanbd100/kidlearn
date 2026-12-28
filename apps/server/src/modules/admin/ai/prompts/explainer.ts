import { EXPLAINER_BODY_MAX_WORDS, LOCALES } from "@kidlearn/types";
import { PLACEHOLDER_ASSET_HOST } from "../placeholder-assets.js";
import { CLASS_RULES, describeClassRules } from "./class-rules.js";
import { GRADE_LABELS, LOCALE_LABELS } from "./labels.js";
import type { LessonPromptInput } from "./lesson.js";

export const EXPLAINER_PROMPT_VERSION = "explainer.v1";

export type ExplainerPromptInput = LessonPromptInput & {
  /** From the lesson body written a moment before. */
  learningObjectives: readonly string[];
};

export function buildExplainerUserPrompt(input: ExplainerPromptInput): string {
  const rules = CLASS_RULES[input.gradeLevel];
  const [fewest, most] = rules.cardCount;
  const objectives = input.learningObjectives
    .map((one) => `- ${one}`)
    .join("\n");

  return `Write this lesson's explainer cards: the deck a child reads to learn the concept.

Class: ${GRADE_LABELS[input.gradeLevel]}
Class fit: ${describeClassRules(input.gradeLevel)}
Subject: ${input.subjectName}
Topic: ${input.topicName}
Lesson focus: ${input.lessonFocus}
Learning objectives:
${objectives}

Cards:
- ${fewest} to ${most} cards, one idea each, in teaching order. Each has a unique short \`id\`.
- \`title\` and \`body\` in both ${LOCALES.map((one) => LOCALE_LABELS[one]).join(" and ")}. A body is at most ${Math.min(rules.cardMaxWords, EXPLAINER_BODY_MAX_WORDS)} words.
- \`keyTerm\` on a card that introduces a term the chapter uses.

Each card's \`layout\`:
- "diagram" — where the idea is numeric or structural. A number-line for counting on, a ten-frame for
  numbers to 20, a fraction-bar for fractions, a labelled-image for the parts of a thing, a bar-chart
  for simple data. Carries \`diagram\` and no \`image\`.
- "image-left" or "image-top" — anything else. Carries \`image\` and no \`diagram\`.
- "example" — a worked example, which a maths lesson should end on. May carry an image or a diagram, or neither.

Pictures:
- Give every \`image\`, a labelled-image diagram's included, \`alt\` text in both languages.
- On the same card write \`illustrationPrompt\`, in English: one clear subject on a plain background,
  with no words, letters or numbers drawn in the picture.
- Every image URL is a placeholder: ${PLACEHOLDER_ASSET_HOST}/image/en/<short-slug>.png and nothing else.`;
}
