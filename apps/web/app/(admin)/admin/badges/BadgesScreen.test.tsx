import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/features/admin/api/editors-api", () => ({
  fetchBadges: vi.fn().mockResolvedValue({ ok: true, data: [] }),
}));

const { BadgesScreen } = await import("./BadgesScreen");

it("keeps an open badge form when Escape is pressed", async () => {
  render(<BadgesScreen />);
  fireEvent.click(
    (await screen.findAllByRole("button", { name: /new badge/i }))[0],
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();

  fireEvent.keyDown(document.body, { key: "Escape" });

  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
