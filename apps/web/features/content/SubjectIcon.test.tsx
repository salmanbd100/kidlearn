import { SUBJECT_ICONS } from "@kidlearn/types";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SubjectIcon } from "./SubjectIcon";

describe("SubjectIcon", () => {
  it.each([
    ["bangla", "অ"],
    ["english", "Abc"],
    ["numbers", "123"],
  ] as const)("writes %s as %s", (icon, glyph) => {
    const { container } = render(<SubjectIcon icon={icon} />);

    expect(container).toHaveTextContent(glyph);
    expect(container.querySelector("svg")).toBeNull();
  });

  it("draws a different picture for every other key", () => {
    const drawings = SUBJECT_ICONS.filter(
      (icon) => !["bangla", "english", "numbers"].includes(icon),
    ).map((icon) => {
      const { container } = render(<SubjectIcon icon={icon} />);
      return container.querySelector("svg")?.innerHTML;
    });

    expect(drawings).not.toContain(undefined);
    expect(new Set(drawings).size).toBe(drawings.length);
  });

  it("stays out of the accessible name", () => {
    const { container } = render(<SubjectIcon icon="bangla" />);

    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });
});
