import type { GradeLevelValue } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { GradeLevelPicker } from "./GradeLevelPicker";

function Harness({ initial = [] }: { initial?: GradeLevelValue[] }) {
  const [value, setValue] = useState<GradeLevelValue[]>(initial);
  return <GradeLevelPicker value={value} onChange={setValue} isBusy={false} />;
}

const grade = (name: string) => screen.getByRole("button", { name });

describe("GradeLevelPicker", () => {
  it("offers every grade, none selected to begin with", () => {
    render(<Harness />);

    for (const name of ["Class 2", "Class 1", "Class 3"]) {
      expect(grade(name)).toHaveAttribute("aria-pressed", "false");
    }
  });

  it("adds a grade on click and removes it on the next", () => {
    render(<Harness />);

    fireEvent.click(grade("Class 1"));
    expect(grade("Class 1")).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(grade("Class 1"));
    expect(grade("Class 1")).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps the others alone when one is toggled", () => {
    render(<Harness initial={["CLASS_2", "CLASS_3"]} />);

    fireEvent.click(grade("Class 1"));

    expect(grade("Class 2")).toHaveAttribute("aria-pressed", "true");
    expect(grade("Class 3")).toHaveAttribute("aria-pressed", "true");
  });

  it("says why an empty selection blocks the save, and links it to the group", () => {
    render(<Harness />);

    const hint = screen.getByText(/Pick at least one/);
    expect(screen.getByRole("group")).toHaveAttribute(
      "aria-describedby",
      hint.id,
    );
  });

  it("swaps the warning for the explanation once something is picked", () => {
    render(<Harness initial={["CLASS_1"]} />);

    expect(screen.queryByText(/Pick at least one/)).toBeNull();
    expect(
      screen.getByText("Which learners this appears for."),
    ).toBeInTheDocument();
  });

  it("disables every toggle while a write is in flight", () => {
    render(<GradeLevelPicker value={[]} onChange={vi.fn()} isBusy={true} />);

    for (const name of ["Class 2", "Class 1", "Class 3"]) {
      expect(grade(name)).toBeDisabled();
    }
  });
});
