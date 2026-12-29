import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CardLabel, splitLeadingEmoji } from "./CardLabel";

describe("splitLeadingEmoji", () => {
  it.each([
    ["🥭 আম", "🥭", "আম"],
    ["🟥", "🟥", ""],
    ["☀️ Sun", "☀️", "Sun"],
    ["👩‍⚕️ Doctor", "👩‍⚕️", "Doctor"],
    ["👍🏽 thumb", "👍🏽", "thumb"],
    ["🇧🇩 Bangladesh", "🇧🇩", "Bangladesh"],
  ])("splits %s", (label, emoji, words) => {
    expect(splitLeadingEmoji(label)).toEqual({ emoji, words });
  });

  it.each(["Apple", "7", "● ● ●", "2 × 3", "🍎🍎🍎", "🍎 🍎", "I like 🍎"])(
    "leaves %s as text",
    (label) => {
      expect(splitLeadingEmoji(label)).toEqual({
        emoji: undefined,
        words: label,
      });
    },
  );
});

describe("CardLabel", () => {
  it("names a card by its words when it has them", () => {
    render(
      <button type="button">
        <CardLabel label="🥭 Mango" size="tile" className="text-lg" />
      </button>,
    );

    expect(screen.getByRole("button", { name: "Mango" })).toBeInTheDocument();
    expect(screen.getByText("🥭")).toBeInTheDocument();
  });

  it("names a card by its emoji when that is all it has", () => {
    render(
      <button type="button">
        <CardLabel label="🥭" size="tile" className="text-lg" />
      </button>,
    );

    expect(screen.getByRole("button", { name: "🥭" })).toBeInTheDocument();
  });
});
