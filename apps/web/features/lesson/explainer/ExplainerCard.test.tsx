import { validExplainer } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { ExplainerCard } from "./ExplainerCard";

const [imageCard, diagramCard, exampleCard] = validExplainer.cards;

function renderCard(
  card: (typeof validExplainer.cards)[number] | undefined,
  locale: "en" | "bn" = "en",
) {
  if (card === undefined) throw new Error("fixture card missing");
  return render(
    <Providers locale={locale}>
      <ExplainerCard card={card} locale={locale} />
    </Providers>,
  ).container;
}

describe("ExplainerCard", () => {
  beforeEach(() => resetI18nForTests());

  it("shows an image card's picture with its alt text in the locale", () => {
    renderCard(imageCard, "bn");

    expect(
      screen.getByRole("img", { name: "সাতটি মাছ আর তিনটি মাছ" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "গুনে এগোই" }),
    ).toBeInTheDocument();
  });

  it("draws a diagram card's diagram in place of a picture", () => {
    const container = renderCard(diagramCard);

    expect(container.querySelector("article")).toHaveAttribute(
      "data-layout",
      "diagram",
    );
    expect(container.querySelectorAll("[data-tick]")).toHaveLength(11);
  });

  it("renders an example card as text alone", () => {
    renderCard(exampleCard);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("7 + 3 = 10")).toBeInTheDocument();
  });

  it("lights no word while nothing is being read", () => {
    const container = renderCard(imageCard);

    expect(container.querySelector("[data-active]")).toBeNull();
  });
});
