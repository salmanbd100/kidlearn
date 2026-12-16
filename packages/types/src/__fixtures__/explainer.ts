/** Canonical explainer payloads, reused by the server and web suites. */
import type { Explainer, ExplainerCard } from "../lesson/explainer.js";

const CDN = "https://cdn.kidlearn.test";

const countOnCard: ExplainerCard = {
  id: "count-on",
  layout: "image-top",
  title: { en: "Counting on", bn: "গুনে এগোই" },
  body: {
    en: "Start at the bigger number and count on.",
    bn: "বড় সংখ্যা থেকে শুরু করে গুনে এগোও।",
  },
  image: {
    kind: "image",
    url: `${CDN}/images/counting-fish.png`,
    alt: { en: "Seven fish and three fish", bn: "সাতটি মাছ আর তিনটি মাছ" },
  },
  narration: {
    en: {
      audio: { kind: "audio", url: `${CDN}/audio/en/count-on.mp3` },
      timings: {
        unit: "word",
        spans: [
          { start: 0, end: 5, tMs: 0 },
          { start: 6, end: 8, tMs: 400 },
        ],
      },
    },
  },
  keyTerm: { en: "count on", bn: "গুনে এগোনো" },
};

const numberLineCard: ExplainerCard = {
  id: "number-line",
  layout: "diagram",
  title: { en: "Hop along the line", bn: "রেখা ধরে লাফ দাও" },
  body: {
    en: "Seven, then hop three more: eight, nine, ten.",
    bn: "সাত, তারপর আরও তিন লাফ: আট, নয়, দশ।",
  },
  diagram: {
    kind: "number-line",
    min: 0,
    max: 10,
    step: 1,
    jumps: [{ from: 7, to: 10 }],
    highlight: [10],
  },
};

const exampleCard: ExplainerCard = {
  id: "example",
  layout: "example",
  title: { en: "Try it", bn: "চেষ্টা করো" },
  body: { en: "7 + 3 = 10", bn: "৭ + ৩ = ১০" },
};

const fractionCard: ExplainerCard = {
  id: "fraction",
  layout: "diagram",
  title: { en: "Half", bn: "অর্ধেক" },
  body: { en: "Two equal parts.", bn: "দুটি সমান ভাগ।" },
  diagram: { kind: "fraction-bar", parts: 2, shaded: 1 },
};

/** Three cards: an image card with English narration, a number-line diagram, a worked example. */
export const validExplainer: Explainer = {
  schemaVersion: 1,
  cards: [countOnCard, numberLineCard, exampleCard],
};

/** No asset URLs at all, so a publish guard has nothing to look up — for suites testing something else. */
export const validExplainerWithoutMedia: Explainer = {
  schemaVersion: 1,
  cards: [numberLineCard, exampleCard, fractionCard],
};
