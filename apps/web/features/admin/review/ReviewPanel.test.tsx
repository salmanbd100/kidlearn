import type { AiJobDetail, ReviewReportEnvelope } from "@kidlearn/types";
import { validExplainerWithoutMedia, validMcq } from "@kidlearn/types";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { draftTextFields } from "./draft-paths";
import { ReviewPanel } from "./ReviewPanel";

const scored = (score: number, rationale: string) => ({ score, rationale });

const COMPLETE: ReviewReportEnvelope = {
  status: "complete",
  judge: {
    provider: "openai",
    model: "gpt-5.4-mini",
    promptVersion: "review.v1",
  },
  moderation: { status: "complete", flagged: false, categories: [] },
  report: {
    classFit: scored(5, "Short sentences."),
    nctbAlignment: scored(4, "Follows the chapter."),
    factualAccuracy: scored(1, "The key is wrong."),
    languageQuality: {
      en: scored(5, "Plain."),
      bn: scored(3, "Reads translated."),
    },
    safety: { ...scored(4, "Mostly calm."), concerns: ["A loud thunderclap"] },
    issues: [
      { severity: "low", path: "title.en", message: "Title is long." },
      {
        severity: "high",
        path: "quizQuestions[0].hints[0].bn",
        locale: "bn",
        message: "The hint gives the answer.",
        suggestion: "Count your fingers.",
      },
      { severity: "medium", path: "explainer.cards[1].body.en", message: "?" },
      { severity: "low", path: "nowhere[9]", message: "Unplaced." },
    ],
  },
};

const secondCard = validExplainerWithoutMedia.cards[1];

const DRAFT: Pick<AiJobDetail, "rawOutput" | "entities"> = {
  rawOutput: {
    parsed: {
      title: { en: "A", bn: "ক" },
      learningObjectives: ["Internal"],
      explainer: { cards: [{ id: "removed-later" }, { id: secondCard?.id }] },
      quizQuestions: [{ prompt: { en: "Q", bn: "প্র" } }],
    },
    entities: { questionIds: ["new-question"] },
  },
  entities: [
    {
      resource: "lessons",
      id: "l",
      label: "A",
      status: "draft",
      // A reviewer deleted the first card, so the draft's second is now the page's first.
      explainer: {
        ...validExplainerWithoutMedia,
        cards: validExplainerWithoutMedia.cards.slice(1),
      },
    },
    {
      resource: "quizzes",
      id: "q",
      label: "A",
      status: "draft",
      questions: [
        { id: "older-question", definition: validMcq },
        { id: "new-question", definition: validMcq },
      ],
    },
  ],
};

function renderPanel(reviewReport: ReviewReportEnvelope | null) {
  render(
    <ReviewPanel job={{ ...DRAFT, reviewReport }} onFollowIssue={() => {}} />,
  );
  return within(screen.getByRole("region", { name: "AI review" }));
}

describe("ReviewPanel", () => {
  it("shows every score with its rationale, the judge, and the moderation result", () => {
    const panel = renderPanel(COMPLETE);

    expect(
      panel.getByText("Reviewed by OpenAI (gpt-5.4-mini) · prompt review.v1"),
    ).toBeInTheDocument();
    expect(panel.getByText("Moderation flagged nothing.")).toBeInTheDocument();
    for (const [term, rationale] of [
      ["Class fit5/5", "Short sentences."],
      ["NCTB alignment4/5", "Follows the chapter."],
      ["Factual accuracy1/5", "The key is wrong."],
      ["Language — English5/5", "Plain."],
      ["Language — Bangla3/5", "Reads translated."],
      ["Safety4/5", "Mostly calm."],
    ] as const) {
      expect(
        panel.getAllByRole("term").map((one) => one.textContent),
      ).toContain(term);
      expect(panel.getByText(rationale)).toBeInTheDocument();
    }
    expect(panel.getByText("A loud thunderclap")).toBeInTheDocument();
  });

  it("lists the worst issue first and links each to the field it names", () => {
    const panel = renderPanel(COMPLETE);

    const links = panel.getAllByRole("link");
    expect(
      links.map((one) => [one.textContent, one.getAttribute("href")]),
    ).toEqual([
      ["quizQuestions[0].hints[0].bn", "#draft-question-new-question"],
      ["explainer.cards[1].body.en", "#draft-card-0"],
      ["title.en", "#draft-text-title"],
    ]);
    // A path the judge got wrong is still shown, only not as a link to the wrong place.
    expect(panel.getByText("nowhere[9]")).toBeInTheDocument();
    expect(
      panel.getByText("Suggested: Count your fingers."),
    ).toBeInTheDocument();
  });

  it.each([
    [
      "skipped",
      "No AI review: no second provider. No AI has checked this draft.",
    ],
    [
      "failed",
      "The AI review failed: no second provider. No AI has checked this draft.",
    ],
  ] as const)("says in words that the review was %s", (status, sentence) => {
    const panel = renderPanel({
      status,
      reason: "no second provider",
      judge: null,
      moderation: {
        status: "skipped",
        flagged: false,
        categories: [],
        reason: "no key",
      },
    });

    expect(panel.getByText(sentence)).toBeInTheDocument();
    expect(
      panel.getByText("Moderation did not run: no key."),
    ).toBeInTheDocument();
    expect(panel.queryByRole("term")).not.toBeInTheDocument();
  });

  it("names what moderation flagged, even when the judge never answered", () => {
    const panel = renderPanel({
      status: "failed",
      judge: null,
      moderation: {
        status: "complete",
        flagged: true,
        categories: ["violence", "self-harm"],
      },
    });

    expect(
      panel.getByText("Moderation flagged this draft: violence, self-harm."),
    ).toBeInTheDocument();
  });

  it("says so when a draft has no review on record", () => {
    // Also what an approved job from before the review shows, so it must not say that no person has checked it.
    expect(
      renderPanel(null).getByText(
        "No AI review: this draft has none on record.",
      ),
    ).toBeInTheDocument();
  });
});

describe("draftTextFields", () => {
  it("lists a story's localised text by path and leaves out internal strings", () => {
    expect(
      draftTextFields({
        parsed: {
          title: { en: "Bina" },
          characterDescriptions: [{ name: "Bina" }],
          pages: [{ text: { en: "One." }, illustrationPrompt: "x" }],
        },
      }),
    ).toEqual([
      { path: "title", text: { en: "Bina" } },
      { path: "pages[0].text", text: { en: "One." } },
    ]);
  });

  it.each([null, {}, { attempts: [] }])("is empty for %j", (rawOutput) => {
    expect(draftTextFields(rawOutput)).toEqual([]);
  });
});
