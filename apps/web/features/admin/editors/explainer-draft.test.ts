import { validExplainer, validExplainerWithoutMedia } from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import {
  compileCard,
  compileDiagram,
  draftFromExplainer,
  emptyDiagramDraft,
  moveCard,
  parseExplainerDraft,
  starterDeck,
  visualForLayout,
  withBody,
} from "./explainer-draft";

describe("explainer-draft", () => {
  it("round-trips a stored explainer unchanged", () => {
    for (const explainer of [validExplainer, validExplainerWithoutMedia]) {
      expect(
        parseExplainerDraft(draftFromExplainer(explainer)).explainer,
      ).toEqual(explainer);
    }
  });

  it("keeps a list's drawn pictures, which it has no field for", () => {
    const [first, second, third] = validExplainer.cards;
    if (!first || !second || !third) throw new Error("fixture card missing");
    const listCard = {
      ...third,
      body: { en: "🌙 Moon. Jupiter: a planet.", bn: "🌙 চাঁদ। বৃহস্পতি: গ্রহ।" },
      listImages: [
        { kind: "image" as const, url: "https://example.com/jupiter.png" },
      ],
    };
    const explainer = { ...validExplainer, cards: [first, second, listCard] };

    expect(
      parseExplainerDraft(draftFromExplainer(explainer)).explainer,
    ).toEqual(explainer);
  });

  it("keeps a card's emoji until the card is given another picture", () => {
    const [first, second, third] = validExplainer.cards;
    if (!first || !second || !third) throw new Error("fixture card missing");
    const card = {
      id: third.id,
      layout: "example" as const,
      title: third.title,
      body: { en: "This is our country.", bn: "এটি আমাদের দেশ।" },
      emoji: "🇧🇩",
    };
    const drafts = draftFromExplainer({
      ...validExplainer,
      cards: [first, second, card],
    });

    expect(parseExplainerDraft(drafts).explainer?.cards[2]).toEqual(card);
    const [draft] = drafts.slice(2);
    if (!draft) throw new Error("draft card missing");
    expect(compileCard({ ...draft, visual: "image" })).not.toHaveProperty(
      "emoji",
    );
  });

  it("sends null for a lesson with no cards", () => {
    expect(parseExplainerDraft([]).explainer).toBeNull();
    expect(draftFromExplainer(null)).toEqual([]);
  });

  it("starts a deck at the minimum size with distinct ids", () => {
    const deck = starterDeck();
    expect(deck).toHaveLength(3);
    expect(new Set(deck.map((card) => card.id)).size).toBe(3);
  });

  it("places an empty title's issue on its field", () => {
    const parsed = parseExplainerDraft(starterDeck());

    expect(parsed.explainer).toBeUndefined();
    expect(parsed.issues.at(["cards", 0, "title", "en"])).toBeDefined();
    expect(parsed.issues.unplaced).toEqual([]);
  });

  it("reports an over-long body on that locale", () => {
    const [first, ...rest] = draftFromExplainer(validExplainerWithoutMedia);
    if (!first) throw new Error("fixture card missing");
    const long = Array.from({ length: 61 }, () => "word").join(" ");

    const parsed = parseExplainerDraft([withBody(first, "bn", long), ...rest]);

    expect(parsed.issues.at(["cards", 0, "body", "bn"])).toMatch(/61 words/);
  });

  it("drops a locale's word timings once its body changes", () => {
    const [first] = draftFromExplainer(validExplainer);
    if (!first) throw new Error("fixture card missing");
    expect(first.narrationTimings.en).toBeDefined();

    expect(
      withBody(first, "en", "New text.").narrationTimings.en,
    ).toBeUndefined();
    expect(withBody(first, "bn", "নতুন।").narrationTimings.en).toBeDefined();
  });

  it("moves a card and leaves the ends in place", () => {
    const deck = starterDeck();
    expect(moveCard(deck, 0, 1).map((card) => card.id)).toEqual([
      "card-2",
      "card-1",
      "card-3",
    ]);
    expect(moveCard(deck, 0, -1)).toEqual(deck);
  });

  it("forces the visual an image or diagram layout needs", () => {
    expect(visualForLayout("image-left", "none")).toBe("image");
    expect(visualForLayout("diagram", "image")).toBe("diagram");
    expect(visualForLayout("example", "none")).toBe("none");
  });

  it("parses hops and keeps a typo as NaN so it is reported", () => {
    const draft = {
      ...emptyDiagramDraft("number-line"),
      jumps: "7 to 10, oops",
    };

    expect(compileDiagram(draft)).toMatchObject({
      jumps: [
        { from: 7, to: 10 },
        { from: Number.NaN, to: Number.NaN },
      ],
    });
  });

  it("emits compareWith only when either compare field is set", () => {
    const base = {
      ...emptyDiagramDraft("fraction-bar"),
      parts: "4",
      shaded: "1",
    };

    expect(compileDiagram(base)).not.toHaveProperty("compareWith");
    expect(compileDiagram({ ...base, compareParts: "2" })).toMatchObject({
      compareWith: { parts: 2 },
    });
  });
});
