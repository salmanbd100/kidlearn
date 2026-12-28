import {
  validDragAnswer,
  validExplainer,
  validMatchPair,
  validMcqWithHints,
  validPictureSelect,
} from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { childFacingText } from "./child-facing-text.js";

describe("childFacingText", () => {
  it("reads a lesson's title, intro, cards, questions, options and hints in both languages", () => {
    const text = childFacingText({
      title: { en: "Count", bn: "গুনি" },
      learningObjectives: ["Internal objective"],
      introScript: { en: "Hello!", bn: "হ্যালো!" },
      explainer: validExplainer,
      quizQuestions: [
        validMcqWithHints,
        validMatchPair,
        validDragAnswer,
        validPictureSelect,
      ],
    });

    const card = validExplainer.cards[0];
    const hint = validMcqWithHints.hints?.[0];
    if (card === undefined || hint === undefined) {
      throw new Error("fixtures changed");
    }
    for (const locale of ["en", "bn"] as const) {
      expect(text[locale]).toEqual(
        expect.arrayContaining([
          locale === "en" ? "Count" : "গুনি",
          locale === "en" ? "Hello!" : "হ্যালো!",
          card.title[locale],
          card.body[locale],
          validMcqWithHints.prompt[locale],
          hint[locale],
          validDragAnswer.sentence[locale],
        ]),
      );
      for (const option of validPictureSelect.options) {
        expect(text[locale]).toContain(option.image.alt?.[locale]);
      }
    }
    expect(text.en).not.toContain("Internal objective");
  });

  it("reads a story's title, moral and pages, and neither its illustration prompts nor its asset URLs", () => {
    const text = childFacingText({
      title: { en: "Bina Shares" },
      moral: { en: "Sharing is kind." },
      characterDescriptions: [{ name: "Bina", visualDescription: "white" }],
      pages: [
        {
          pageNumber: 1,
          text: { en: "Bina has a mango." },
          illustrationPrompt: "Bina holds a mango",
          image: { url: "https://example.test/x.png" },
        },
      ],
    });

    expect(text).toEqual({
      en: ["Bina Shares", "Sharing is kind.", "Bina has a mango."],
      bn: [],
    });
  });
});
