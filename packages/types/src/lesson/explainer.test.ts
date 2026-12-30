import { describe, expect, it } from "vitest";
import { validExplainer } from "../__fixtures__/explainer.js";
import {
  countWords,
  EXPLAINER_BODY_MAX_WORDS,
  type ExplainerCard,
  ExplainerSchema,
  readExplainer,
  readLessonPicture,
} from "./explainer.js";

const [imageCard, diagramCard, exampleCard] = validExplainer.cards;

function withCards(...cards: unknown[]) {
  return { schemaVersion: 1, cards };
}

function issues(json: unknown): string[] {
  const result = ExplainerSchema.safeParse(json);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join("."));
}

function words(count: number): string {
  return Array.from({ length: count }, () => "শব্দ").join(" ");
}

describe("countWords", () => {
  it("splits on any run of Unicode whitespace, after trimming", () => {
    expect(countWords("  one two\tthree\n ")).toBe(3);
    expect(countWords("")).toBe(0);
  });
});

describe("listImages", () => {
  const image = { kind: "image", url: "https://example.com/jupiter.png" };
  const list = (change: object) =>
    withCards(imageCard, diagramCard, {
      ...exampleCard,
      body: {
        en: "🌙 Moon: a satellite. Jupiter: a planet.",
        bn: "🌙 চাঁদ: উপগ্রহ। বৃহস্পতি: গ্রহ।",
      },
      listImages: [image],
      ...change,
    });

  it("takes one drawing for each thing with no emoji", () => {
    expect(issues(list({}))).toEqual([]);
  });

  it("refuses a drawing too many, on the body", () => {
    expect(issues(list({ listImages: [image, image] }))).toEqual([
      "cards.2.body.en",
      "cards.2.body.bn",
    ]);
  });

  it("refuses things listed in another order in the other language", () => {
    const bn = "বৃহস্পতি: গ্রহ। 🌙 চাঁদ: উপগ্রহ।";
    const en = "🌙 Moon: a satellite. Jupiter: a planet.";
    expect(issues(list({ body: { en, bn } }))).toEqual(["cards.2.listImages"]);
  });
});

describe("a card's emoji", () => {
  const plain = {
    ...exampleCard,
    body: { en: "This is our country.", bn: "এটি আমাদের দেশ।" },
  };

  it("takes one emoji on a card of words", () => {
    const card = { ...plain, emoji: "🇧🇩" };
    expect(issues(withCards(imageCard, diagramCard, card))).toEqual([]);
  });

  it("refuses words, two emoji, a second picture and a list of pictures", () => {
    const listed = { en: "A: 🍎 Apple. B: ⚽ Ball.", bn: "আ: 🥭 আম।" };
    for (const [change, path] of [
      [{ emoji: "flag" }, "cards.2.emoji"],
      [{ emoji: "🍎🍎" }, "cards.2.emoji"],
      [{ emoji: "🍎", image: imageCard.image }, "cards.2.emoji"],
      [{ emoji: "🍎", body: listed }, "cards.2.body.en"],
    ] as const) {
      const deck = withCards(imageCard, diagramCard, { ...plain, ...change });
      expect(issues(deck)).toContain(path);
    }
  });
});

describe("readLessonPicture", () => {
  const words = {
    ...exampleCard,
    image: undefined,
    diagram: undefined,
    body: { en: "Read this.", bn: "এটি পড়ো।" },
  };
  const list = {
    ...words,
    body: { en: "🐄 Cow: Moo. 🐱 Cat: Meow.", bn: "🐄 গরু: হাম্বা। 🐱 বিড়াল: মিউ।" },
  };

  it("prefers a drawn picture, then the first emoji", () => {
    expect(readLessonPicture([words, list, diagramCard])?.kind).toBe("diagram");
    expect(readLessonPicture([words, list])).toEqual({
      kind: "emoji",
      emoji: "🐄",
    });
    expect(readLessonPicture([{ ...words, emoji: "🗼" }, list])).toEqual({
      kind: "emoji",
      emoji: "🗼",
    });
  });

  it("finds nothing in a lesson of words", () => {
    expect(readLessonPicture([words, words])).toBeUndefined();
  });
});

describe("ExplainerSchema", () => {
  it("accepts the fixture", () => {
    expect(issues(validExplainer)).toEqual([]);
  });

  it("rejects two cards and seven cards", () => {
    expect(issues(withCards(imageCard, diagramCard))).toContain("cards");
    const seven = Array.from({ length: 7 }, (_, index) => ({
      ...exampleCard,
      id: `c${index}`,
    }));
    expect(issues(withCards(...seven))).toContain("cards");
  });

  it(`accepts ${EXPLAINER_BODY_MAX_WORDS} words and rejects ${EXPLAINER_BODY_MAX_WORDS + 1}, in Bangla too`, () => {
    const at: ExplainerCard = {
      ...exampleCard,
      body: { en: "x", bn: words(60) },
    };
    const over: ExplainerCard = {
      ...exampleCard,
      body: { en: "x", bn: words(61) },
    };
    expect(issues(withCards(imageCard, diagramCard, at))).toEqual([]);
    expect(issues(withCards(imageCard, diagramCard, over))).toContain(
      "cards.2.body.bn",
    );
  });

  it("rejects a card missing its Bangla text", () => {
    const card = { ...exampleCard, title: { en: "Try it" } };
    expect(issues(withCards(imageCard, diagramCard, card))).toContain(
      "cards.2.title.bn",
    );
  });

  it("rejects a title or body that is only spaces", () => {
    const card = {
      ...exampleCard,
      title: { ...exampleCard.title, en: "   " },
      body: { ...exampleCard.body, bn: " \n " },
    };
    const found = issues(withCards(imageCard, diagramCard, card));
    expect(found).toContain("cards.2.title.en");
    expect(found).toContain("cards.2.body.bn");
  });

  it("rejects a diagram layout without a diagram", () => {
    const { diagram: _, ...card } = diagramCard;
    expect(issues(withCards(imageCard, card, exampleCard))).toContain(
      "cards.1.diagram",
    );
  });

  it("rejects an image layout without an image", () => {
    const { image: _, ...card } = imageCard;
    expect(issues(withCards(card, diagramCard, exampleCard))).toContain(
      "cards.0.image",
    );
  });

  it("rejects a card image without alt text", () => {
    const card = {
      ...imageCard,
      image: { kind: "image", url: "https://cdn.kidlearn.test/a.png" },
    };
    expect(issues(withCards(card, diagramCard, exampleCard))).toContain(
      "cards.0.image.alt",
    );
  });

  it("lets an example carry neither image nor diagram", () => {
    expect(
      issues(withCards(imageCard, diagramCard, { ...exampleCard, id: "e2" })),
    ).toEqual([]);
  });

  it("rejects duplicate card ids", () => {
    expect(
      issues(
        withCards(imageCard, diagramCard, {
          ...exampleCard,
          id: imageCard?.id,
        }),
      ),
    ).toContain("cards.2.id");
  });

  it("rejects a narration span past the end of the body", () => {
    const card = {
      ...exampleCard,
      narration: {
        en: {
          audio: { kind: "audio", url: "https://cdn.kidlearn.test/a.mp3" },
          timings: { unit: "word", spans: [{ start: 0, end: 500, tMs: 0 }] },
        },
      },
    };
    expect(issues(withCards(imageCard, diagramCard, card))).toContain(
      "cards.2.narration.en.timings.spans.0",
    );
  });

  it("rejects a key the schema does not declare on write", () => {
    expect(issues({ ...validExplainer, theme: "ocean" })).not.toEqual([]);
  });
});

describe("readExplainer", () => {
  it("drops an unknown key from a newer version, at every depth", () => {
    const stored = {
      ...validExplainer,
      theme: "ocean",
      cards: validExplainer.cards.map((card) => ({
        ...card,
        mood: "happy",
        ...(card.diagram
          ? { diagram: { ...card.diagram, colour: "blue" } }
          : {}),
      })),
    };
    const result = readExplainer(stored);
    expect(result.success).toBe(true);
    expect(result.data).toEqual(validExplainer);
  });

  it("still enforces the rules", () => {
    expect(readExplainer({ schemaVersion: 1, cards: [] }).success).toBe(false);
    expect(readExplainer(null).success).toBe(false);
  });
});
