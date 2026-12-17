import { type Explainer, ExplainerSchema } from "@kidlearn/types";
import type { Prisma } from "@prisma/client";

/**
 * Dev explainer decks (spec 44 Requirement 8), keyed by lesson slug. Pictures use `placehold.co` and narration the
 * unresolvable `cdn.kidlearn.test`, for the reasons `journey.ts`'s header gives: one card's English clip is silent,
 * so a child walks both the speaker that fails to play and, in Bangla, the speaker that is hidden.
 */

const PLACEHOLDER_CDN = "https://placehold.co";
const ASSET_CDN = "https://cdn.kidlearn.test";

type LocalizedText = { en: string; bn: string };

function picture(text: string, colour: string, alt: LocalizedText) {
  return {
    kind: "image" as const,
    url: `${PLACEHOLDER_CDN}/640x480/${colour}/FFFFFF/png?text=${encodeURIComponent(text)}`,
    alt,
  };
}

const letterADeck = (prefix: string): Explainer => ({
  schemaVersion: 1,
  cards: [
    {
      id: `${prefix}-meet-a`,
      layout: "image-top",
      title: { en: "This is A", bn: "এটি A" },
      body: {
        en: "A is the first letter. Say it with me: A!",
        bn: "A হলো প্রথম বর্ণ। আমার সাথে বলো: A!",
      },
      image: picture("A", "F57C00", {
        en: "A big orange letter A",
        bn: "একটি বড় কমলা A বর্ণ",
      }),
      narration: {
        en: {
          audio: {
            kind: "audio",
            url: `${ASSET_CDN}/audio/en/${prefix}-meet-a.mp3`,
          },
        },
      },
      keyTerm: { en: "letter", bn: "বর্ণ" },
    },
    {
      id: `${prefix}-apple`,
      layout: "image-left",
      title: { en: "A for apple", bn: "A দিয়ে apple" },
      body: {
        en: "Apple starts with A. Can you hear the A at the start?",
        bn: "Apple শব্দটি A দিয়ে শুরু। শুরুতে A শুনতে পাচ্ছ?",
      },
      image: picture("apple", "C62828", {
        en: "A red apple",
        bn: "একটি লাল আপেল",
      }),
    },
    {
      id: `${prefix}-alligator`,
      layout: "image-left",
      title: { en: "A for alligator", bn: "A দিয়ে alligator" },
      body: {
        en: "Alligator starts with A too. A, a, alligator!",
        bn: "Alligator শব্দটিও A দিয়ে শুরু। A, a, alligator!",
      },
      image: picture("alligator", "2E7D32", {
        en: "A smiling green alligator",
        bn: "একটি হাসিখুশি সবুজ কুমির",
      }),
    },
  ],
});

const DECKS: Record<string, Explainer> = {
  "letter-a-sounds": letterADeck("letter-a-sounds"),
  "letter-a-practice": letterADeck("letter-a-practice"),
  "trace-letter-a": {
    schemaVersion: 1,
    cards: [
      {
        id: "trace-shape",
        layout: "image-top",
        title: { en: "A has three lines", bn: "A-তে তিনটি রেখা" },
        body: {
          en: "Two lines lean together like a roof. One line goes across the middle.",
          bn: "দুটি রেখা ছাদের মতো একসাথে হেলে থাকে। একটি রেখা মাঝখান দিয়ে আড়াআড়ি যায়।",
        },
        image: picture("/\\", "EF6C00", {
          en: "Two lines meeting at the top like a roof",
          bn: "ছাদের মতো উপরে মেলা দুটি রেখা",
        }),
      },
      {
        id: "trace-order",
        layout: "image-left",
        title: { en: "Start at the top", bn: "উপর থেকে শুরু করো" },
        body: {
          en: "Go down to the left, then down to the right. Last, draw the line across.",
          bn: "বাঁ দিকে নিচে নামো, তারপর ডান দিকে নিচে। শেষে আড়াআড়ি রেখা টানো।",
        },
        image: picture("1 2 3", "FB8C00", {
          en: "The three strokes of A, numbered",
          bn: "A-এর তিনটি টান, নম্বরসহ",
        }),
      },
      {
        id: "trace-try",
        layout: "example",
        title: { en: "Your turn", bn: "এবার তোমার পালা" },
        body: {
          en: "Down, down, across. That is A!",
          bn: "নিচে, নিচে, আড়াআড়ি। এই হলো A!",
        },
      },
    ],
  },
  "count-the-fish": {
    schemaVersion: 1,
    cards: [
      {
        id: "fish-one-each",
        layout: "image-top",
        title: {
          en: "One number for each fish",
          bn: "প্রতিটি মাছের জন্য একটি সংখ্যা",
        },
        body: {
          en: "Touch each fish once and say a number: one, two, three.",
          bn: "প্রতিটি মাছ একবার ছুঁয়ে একটি সংখ্যা বলো: এক, দুই, তিন।",
        },
        image: picture("1 2 3", "00838F", {
          en: "Three fish in a row",
          bn: "সারিতে তিনটি মাছ",
        }),
        keyTerm: { en: "count", bn: "গোনা" },
      },
      {
        id: "fish-ten-frame",
        layout: "diagram",
        title: { en: "Fish in a frame", bn: "ফ্রেমে মাছ" },
        body: {
          en: "Each box holds one fish. Three boxes are full, so there are three fish.",
          bn: "প্রতিটি ঘরে একটি মাছ। তিনটি ঘর ভরা, তাই মাছ তিনটি।",
        },
        diagram: { kind: "ten-frame", frames: 1, filled: 3 },
      },
      {
        id: "fish-number-line",
        layout: "diagram",
        title: { en: "Hop to count", bn: "লাফ দিয়ে গুনি" },
        body: {
          en: "Start at one and hop: two, three. Each hop is one more fish.",
          bn: "এক থেকে শুরু করে লাফ দাও: দুই, তিন। প্রতিটি লাফে আরও একটি মাছ।",
        },
        diagram: {
          kind: "number-line",
          min: 0,
          max: 5,
          step: 1,
          jumps: [
            { from: 1, to: 2 },
            { from: 2, to: 3 },
          ],
          highlight: [3],
        },
      },
      {
        id: "fish-example",
        layout: "example",
        title: { en: "How many?", bn: "কতগুলো?" },
        body: {
          en: "One, two, three. There are 3 fish!",
          bn: "এক, দুই, তিন। মাছ আছে ৩টি!",
        },
      },
    ],
  },
  "meet-the-dolphin": {
    schemaVersion: 1,
    cards: [
      {
        id: "dolphin-hello",
        layout: "image-top",
        title: { en: "Hello, dolphin", bn: "হ্যালো, ডলফিন" },
        body: {
          en: "Dolphins live in the sea. They swim fast and love to play.",
          bn: "ডলফিন সমুদ্রে থাকে। তারা দ্রুত সাঁতার কাটে আর খেলতে ভালোবাসে।",
        },
        image: picture("dolphin", "0277BD", {
          en: "A blue dolphin jumping",
          bn: "লাফ দেওয়া একটি নীল ডলফিন",
        }),
      },
      {
        id: "dolphin-parts",
        layout: "diagram",
        title: { en: "Parts of a dolphin", bn: "ডলফিনের অংশ" },
        body: {
          en: "A fin on its back, a tail to swim and a blowhole to breathe.",
          bn: "পিঠে একটি পাখনা, সাঁতারের জন্য লেজ, আর শ্বাস নেওয়ার জন্য একটি ছিদ্র।",
        },
        diagram: {
          kind: "labelled-image",
          image: picture("dolphin", "0288D1", {
            en: "A dolphin seen from the side",
            bn: "পাশ থেকে দেখা একটি ডলফিন",
          }),
          labels: [
            { x: 0.5, y: 0.2, text: { en: "fin", bn: "পাখনা" } },
            { x: 0.9, y: 0.55, text: { en: "tail", bn: "লেজ" } },
            { x: 0.3, y: 0.3, text: { en: "blowhole", bn: "শ্বাসছিদ্র" } },
          ],
        },
        keyTerm: { en: "blowhole", bn: "শ্বাসছিদ্র" },
      },
      {
        id: "dolphin-breathe",
        layout: "image-left",
        title: { en: "Dolphins breathe air", bn: "ডলফিন বাতাসে শ্বাস নেয়" },
        body: {
          en: "A dolphin comes up to the top of the water to take a breath.",
          bn: "শ্বাস নিতে ডলফিন পানির উপরে উঠে আসে।",
        },
        image: picture("air", "4FC3F7", {
          en: "A dolphin at the water's surface",
          bn: "পানির উপরে একটি ডলফিন",
        }),
      },
    ],
  },
};

/** The lesson's deck as JSON for Prisma, parsed first so a broken fixture fails the seed rather than the player. */
export function explainerFor(slug: string): Prisma.InputJsonValue | undefined {
  const deck = DECKS[slug];
  if (deck === undefined) return undefined;
  return JSON.parse(JSON.stringify(ExplainerSchema.parse(deck)));
}
