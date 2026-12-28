import type { WorldSummaryResponse } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { WorldBanner } from "./WorldBanner";

const OCEAN: WorldSummaryResponse = {
  id: "world_ocean",
  slug: "ocean",
  name: "Ocean World",
  palette: { primary: "#0277BD", secondary: "#80DEEA" },
  mascot: { id: "asset_1", url: "/dev/dolphin.svg", kind: "image" },
};

function renderBanner(world: WorldSummaryResponse, locale: "en" | "bn" = "en") {
  resetI18nForTests();
  return render(
    <Providers locale={locale}>
      <WorldBanner world={world} lessonsDone={2} lessonsTotal={3} />
    </Providers>,
  );
}

describe("WorldBanner", () => {
  it("heads the screen with the world's name, in its colours, beside its mascot", () => {
    const { container } = renderBanner(OCEAN);

    expect(
      screen.getByRole("heading", { level: 1, name: "Ocean World" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveStyle({
      backgroundImage: "linear-gradient(160deg, #0277BD, #80DEEA)",
    });
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("still names a world that has no mascot or colours yet", () => {
    const { container } = renderBanner({ ...OCEAN, mascot: null, palette: {} });

    expect(
      screen.getByRole("heading", { name: "Ocean World" }),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("banner")).toHaveClass("bg-card");
  });

  it("counts the finished lessons, in the child's own numerals", () => {
    const { unmount } = renderBanner(OCEAN);
    expect(screen.getByText("2 of 3 done")).toBeInTheDocument();
    unmount();

    renderBanner(OCEAN, "bn");
    expect(screen.getByText("৩টির মধ্যে ২টি শেষ")).toBeInTheDocument();
  });
});
