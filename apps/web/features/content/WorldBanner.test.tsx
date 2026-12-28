import type { WorldSummaryResponse } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WorldBanner } from "./WorldBanner";

const OCEAN: WorldSummaryResponse = {
  id: "world_ocean",
  slug: "ocean",
  name: "Ocean World",
  palette: { primary: "#0277BD", secondary: "#80DEEA" },
  mascot: { id: "asset_1", url: "/dev/dolphin.svg", kind: "image" },
};

describe("WorldBanner", () => {
  it("heads the screen with the world's name, in its colours, beside its mascot", () => {
    const { container } = render(<WorldBanner world={OCEAN} />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Ocean World" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveStyle({
      backgroundImage: "linear-gradient(160deg, #0277BD, #80DEEA)",
    });
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("still names a world that has no mascot or colours yet", () => {
    const { container } = render(
      <WorldBanner world={{ ...OCEAN, mascot: null, palette: {} }} />,
    );

    expect(
      screen.getByRole("heading", { name: "Ocean World" }),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("banner")).toHaveClass("bg-card");
  });
});
