import type { ContentStatusValue } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TransitionButtons } from "./TransitionButtons";

describe("TransitionButtons", () => {
  it.each<[ContentStatusValue, string, ContentStatusValue]>([
    ["draft", "Publish", "published"],
    ["published", "Back to draft", "draft"],
  ])("offers a %s row only %s", (status, label, to) => {
    const onTransition = vi.fn();
    render(
      <TransitionButtons
        status={status}
        isBusy={false}
        onTransition={onTransition}
      />,
    );

    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: label }));

    expect(onTransition).toHaveBeenCalledExactlyOnceWith(to);
  });

  it("disables the button while a transition is in flight", () => {
    render(<TransitionButtons status="draft" isBusy onTransition={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
  });
});
