import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KeyText } from "./KeyText";

describe("KeyText", () => {
  it("draws the marked word apart, and never the marks", () => {
    const { container } = render(<KeyText text="Trace the *triangle*." />);

    expect(container.textContent).toBe("Trace the triangle.");
    expect(container.querySelector("mark")?.textContent).toBe("triangle");
  });

  it("finds an unmarked key letter only in a question", () => {
    const text = "Which word starts with E?";

    expect(
      render(<KeyText text={text} isQuestion />).container.querySelector("mark")
        ?.textContent,
    ).toBe("E");
    expect(
      render(<KeyText text={text} />).container.querySelector("mark"),
    ).toBeNull();
  });
});
