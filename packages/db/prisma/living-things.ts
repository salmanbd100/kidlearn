import {
  type DragDropActivity,
  DragDropActivitySchema,
  type McqQuestion,
  McqQuestionSchema,
  type QuizDifficulty,
  type QuizHint,
} from "@kidlearn/types";

/**
 * The Space World Science lesson's activity and quiz (Class 3). Text-only and without narration, unlike `journey.ts`'s
 * Class 1 payloads: read-aloud is off by default at this class. The pool is larger than the six questions served, with
 * two or more of each tier, so the server's mix has something to pick from.
 */

type LocalizedText = { en: string; bn: string };

const LIVING: LocalizedText = { en: "Living", bn: "জীব" };
const NON_LIVING: LocalizedText = { en: "Non-living", bn: "জড়" };

export const SORT_LIVING_THINGS: DragDropActivity =
  DragDropActivitySchema.parse({
    schemaVersion: 1,
    type: "drag_drop",
    instruction: {
      en: "Is it living or non-living? Put each one in its place.",
      bn: "এটি জীব না জড়? প্রতিটিকে ঠিক জায়গায় রাখো।",
    },
    items: [
      { id: "mango-tree", label: { en: "Mango tree", bn: "আম গাছ" } },
      { id: "stone", label: { en: "Stone", bn: "পাথর" } },
      { id: "cow", label: { en: "Cow", bn: "গরু" } },
      { id: "chair", label: { en: "Chair", bn: "চেয়ার" } },
    ],
    targets: [
      { id: "living", label: LIVING },
      { id: "non-living", label: NON_LIVING },
    ],
    correctMappings: [
      { itemId: "mango-tree", targetId: "living" },
      { itemId: "stone", targetId: "non-living" },
      { itemId: "cow", targetId: "living" },
      { itemId: "chair", targetId: "non-living" },
    ],
  });

function mcq(
  difficulty: QuizDifficulty,
  prompt: LocalizedText,
  /** The first option is the correct one here; `rotate` decides where the child sees it. */
  answers: readonly [LocalizedText, LocalizedText, LocalizedText],
  rotate: 0 | 1 | 2,
  hint: QuizHint,
): McqQuestion {
  const options = answers.map((text, index) => ({
    id: `option-${index + 1}`,
    text,
  }));
  return McqQuestionSchema.parse({
    schemaVersion: 1,
    type: "mcq",
    prompt,
    options: [...options.slice(rotate), ...options.slice(0, rotate)],
    correctOptionId: "option-1",
    difficulty,
    hints: [hint],
  });
}

export const LIVING_THINGS_QUESTIONS: McqQuestion[] = [
  mcq(
    "easy",
    { en: "Which one is living?", bn: "কোনটি জীব?" },
    [
      { en: "A bird", bn: "পাখি" },
      { en: "A ball", bn: "বল" },
      { en: "A book", bn: "বই" },
    ],
    1,
    {
      en: "Which one eats and grows?",
      bn: "কোনটি খায় আর বড় হয়?",
    },
  ),
  mcq(
    "easy",
    { en: "Which one is non-living?", bn: "কোনটি জড়?" },
    [
      { en: "A spoon", bn: "চামচ" },
      { en: "A fish", bn: "মাছ" },
      { en: "A rose plant", bn: "গোলাপ গাছ" },
    ],
    2,
    {
      en: "Which one never needs food?",
      bn: "কোনটির কখনো খাবার লাগে না?",
    },
  ),
  mcq(
    "easy",
    { en: "What do all living things need?", bn: "সব জীবের কী দরকার?" },
    [
      { en: "Food and water", bn: "খাদ্য ও পানি" },
      { en: "Shoes", bn: "জুতা" },
      { en: "Toys", bn: "খেলনা" },
    ],
    0,
    {
      en: "Think about what keeps you alive every day.",
      bn: "প্রতিদিন তোমাকে কী বাঁচিয়ে রাখে, ভাবো।",
    },
  ),
  mcq(
    "medium",
    { en: "A kitten becomes a cat. It…", bn: "বিড়ালছানা বড় বিড়াল হয়। সে…" },
    [
      { en: "grows", bn: "বেড়ে ওঠে" },
      { en: "melts", bn: "গলে যায়" },
      { en: "breaks", bn: "ভেঙে যায়" },
    ],
    2,
    {
      en: "The same thing happens to you every year.",
      bn: "প্রতি বছর তোমারও এমন হয়।",
    },
  ),
  mcq(
    "medium",
    { en: "Is a plant living?", bn: "উদ্ভিদ কি জীব?" },
    [
      { en: "Yes, it grows and needs water", bn: "হ্যাঁ, এটি বাড়ে ও পানি লাগে" },
      { en: "No, it cannot walk", bn: "না, এটি হাঁটতে পারে না" },
      { en: "No, it cannot talk", bn: "না, এটি কথা বলতে পারে না" },
    ],
    1,
    {
      en: "Think of a seed a week after you sow it.",
      bn: "বীজ বোনার এক সপ্তাহ পরের কথা ভাবো।",
    },
  ),
  mcq(
    "medium",
    { en: "What comes out of a hen's egg?", bn: "মুরগির ডিম থেকে কী বের হয়?" },
    [
      { en: "A chick", bn: "ছানা" },
      { en: "A stone", bn: "পাথর" },
      { en: "A seed", bn: "বীজ" },
    ],
    1,
    {
      en: "Living things have young ones like themselves.",
      bn: "জীব নিজের মতো নতুন জীবের জন্ম দেয়।",
    },
  ),
  mcq(
    "hard",
    {
      en: "A toy car moves. Why is it still non-living?",
      bn: "খেলনা গাড়ি চলে। তবু এটি জড় কেন?",
    },
    [
      { en: "It does not grow or eat", bn: "এটি বাড়ে না, খায়ও না" },
      { en: "It is too small", bn: "এটি খুব ছোট" },
      { en: "It has wheels", bn: "এর চাকা আছে" },
    ],
    2,
    {
      en: "Moving alone is not enough. What else do living things do?",
      bn: "শুধু চললেই হয় না। জীব আর কী করে?",
    },
  ),
  mcq(
    "hard",
    {
      en: "Which list has only living things?",
      bn: "কোন তালিকায় শুধু জীব আছে?",
    },
    [
      { en: "Grass, ant, duck", bn: "ঘাস, পিঁপড়া, হাঁস" },
      { en: "Grass, stone, duck", bn: "ঘাস, পাথর, হাঁস" },
      { en: "Cloud, ant, chair", bn: "মেঘ, পিঁপড়া, চেয়ার" },
    ],
    1,
    {
      en: "Check every word. One wrong word spoils the list.",
      bn: "প্রতিটি শব্দ দেখো। একটি ভুল হলেই তালিকা ভুল।",
    },
  ),
];
