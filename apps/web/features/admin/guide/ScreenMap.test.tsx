import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScreenMap } from "./ScreenMap";

describe("ScreenMap", () => {
  it("names each region by its title alone and explains the chosen one", () => {
    render(<ScreenMap />);

    const detail = screen.getByRole("button", { name: /^\d+\s*Detail panel$/ });
    fireEvent.click(detail);

    expect(detail).toHaveAttribute("aria-current", "true");
    expect(screen.getByText(/Appears under the columns/)).toBeInTheDocument();
  });
});
