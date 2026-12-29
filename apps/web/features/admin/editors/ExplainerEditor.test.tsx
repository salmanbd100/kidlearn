import { validExplainerWithoutMedia } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { ExplainerEditor } from "./ExplainerEditor";
import {
  type CardDraft,
  draftFromExplainer,
  parseExplainerDraft,
} from "./explainer-draft";

beforeEach(() => {
  // The media pickers list the library; an empty one is enough here.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ data: [] })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Harness({ initial }: { initial: CardDraft[] }) {
  const [cards, setCards] = useState(initial);
  return (
    <ExplainerEditor
      cards={cards}
      parsed={parseExplainerDraft(cards)}
      isBusy={false}
      onChange={setCards}
    />
  );
}

function renderEditor(initial: CardDraft[] = []) {
  return render(
    <Providers locale="en">
      <Harness initial={initial} />
    </Providers>,
  );
}

const cardIds = () =>
  screen
    .getAllByLabelText<HTMLInputElement>("Card id")
    .map((input) => input.value);

describe("ExplainerEditor", () => {
  it("starts a deck of three cards on request", () => {
    renderEditor();

    fireEvent.click(
      screen.getByRole("button", { name: "Add explainer cards" }),
    );

    expect(cardIds()).toEqual(["card-1", "card-2", "card-3"]);
    expect(
      screen.getByRole("button", { name: "Remove card 1" }),
    ).toBeDisabled();
  });

  it("adds, reorders and removes cards", () => {
    renderEditor(draftFromExplainer(validExplainerWithoutMedia));

    fireEvent.click(screen.getByRole("button", { name: "Add card" }));
    expect(cardIds()).toEqual(["number-line", "example", "fraction", "card-4"]);

    fireEvent.click(screen.getByRole("button", { name: "Move card 1 down" }));
    expect(cardIds()).toEqual(["example", "number-line", "fraction", "card-4"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove card 4" }));
    expect(
      screen.getByRole("alertdialog", { name: "Remove card 4?" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Remove card" }));
    expect(cardIds()).toEqual(["example", "number-line", "fraction"]);
  });

  it("keeps the deck when removing every card is cancelled", () => {
    renderEditor(draftFromExplainer(validExplainerWithoutMedia));
    const before = cardIds();
    const removeAll = { name: "Remove all cards" };

    fireEvent.click(screen.getByRole("button", removeAll));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(cardIds()).toEqual(before);

    fireEvent.click(screen.getByRole("button", removeAll));
    fireEvent.click(screen.getByRole("button", removeAll));
    expect(screen.queryAllByLabelText("Card id")).toHaveLength(0);
  });

  it("previews valid cards with the child's card component", () => {
    renderEditor(draftFromExplainer(validExplainerWithoutMedia));

    for (const number of [1, 2, 3]) {
      const preview = screen.getByRole("region", {
        name: `Card ${number} preview`,
      });
      expect(preview.querySelectorAll("article[data-card]")).toHaveLength(1);
    }
  });

  it("counts words and flags a body past the limit", () => {
    renderEditor(draftFromExplainer(validExplainerWithoutMedia));

    const body = screen.getAllByLabelText("Text (English)")[0];
    if (!body) throw new Error("body field missing");
    fireEvent.change(body, {
      target: { value: Array.from({ length: 61 }, () => "word").join(" ") },
    });

    expect(screen.getByText("61 / 60 words")).toBeInTheDocument();
    expect(screen.getByText(/body has 61 words/)).toBeInTheDocument();
    expect(
      screen.getByText("Card 1 appears here once it is valid."),
    ).toBeInTheDocument();
  });
});
