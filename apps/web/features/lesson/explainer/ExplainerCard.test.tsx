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

  describe("a body that lists pictured things", () => {
    const listCard = {
      id: "learn",
      layout: "example" as const,
      title: { en: "Look and learn", bn: "দেখি ও শিখি" },
      body: { en: "A: 🍎 Apple. B: ⚽ Ball.", bn: "A: 🍎 Apple। B: ⚽ Ball।" },
    };

    it("draws one tile for each thing, read as its letter and word", () => {
      renderCard(listCard, "bn");

      const tiles = screen.getAllByRole("listitem");
      expect(tiles.map((tile) => tile.textContent)).toEqual([
        "A🍎Apple",
        "B⚽Ball",
      ]);
      expect(screen.getByText("🍎")).toHaveAttribute("aria-hidden", "true");
    });

    it("draws the card's own picture for a thing with no emoji", () => {
      const container = renderCard({
        ...listCard,
        body: {
          en: "🌙 Moon: a satellite. Jupiter: a planet.",
          bn: "🌙 চাঁদ: উপগ্রহ। বৃহস্পতি: গ্রহ।",
        },
        listImages: [{ kind: "image", url: "https://example.com/jupiter.png" }],
      });

      const [moon, jupiter] = screen.getAllByRole("listitem");
      expect(container.querySelectorAll("img")).toHaveLength(1);
      expect(moon?.querySelector("img")).toBeNull();
      expect(jupiter?.querySelector("img")).toHaveAttribute(
        "src",
        expect.stringContaining("jupiter.png"),
      );
    });

    it("lights the tile being read", () => {
      const audio = {
        kind: "audio" as const,
        url: "https://example.com/a.mp3",
      };
      const spans = [
        { start: 0, end: 12, tMs: 0 },
        { start: 13, end: 23, tMs: 1000 },
      ];
      render(
        <Providers locale="en">
          <ExplainerCard
            card={{
              ...listCard,
              narration: {
                en: { audio, timings: { unit: "sentence", spans } },
              },
            }}
            locale="en"
            elapsedMs={1200}
          />
        </Providers>,
      );

      const [apple, ball] = screen.getAllByRole("listitem");
      expect(apple).not.toHaveAttribute("data-active");
      expect(ball).toHaveAttribute("data-active");
    });
  });

  it("lights no word while nothing is being read", () => {
    const container = renderCard(imageCard);

    expect(container.querySelector("[data-active]")).toBeNull();
  });
});
