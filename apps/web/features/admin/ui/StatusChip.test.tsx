import { CONTENT_STATUSES } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusChip } from "./StatusChip";

/** Only `published` may read as live; a wrong tone on a new status would mislead. */

describe("StatusChip", () => {
  it("gives published the live tone, and nothing else", () => {
    for (const status of CONTENT_STATUSES) {
      const { unmount } = render(<StatusChip status={status} />);
      const chip = screen.getByText(/\w/);

      if (status === "published") {
        expect(chip.className).toContain("text-success");
      } else {
        expect(chip.className).not.toContain("text-success");
      }
      unmount();
    }
  });

  it("has a label for every status the matrix can hold", () => {
    for (const status of CONTENT_STATUSES) {
      const { unmount } = render(<StatusChip status={status} />);
      expect(screen.getByText(/\w/).textContent?.trim()).not.toBe("");
      unmount();
    }
  });
});
