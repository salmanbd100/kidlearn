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

  it.each([
    ["বড়", "pt-[0.1em]", "pb-[0.18em]"],
    ["মা", "pt-[0.1em]", "pb-0"],
    ["পানিতে", "pt-[0.4em]", "pb-0"],
    ["পর্দা", "pt-[0.4em]", "pb-0"],
    ["কুকুর", "pt-[0.1em]", "pb-[0.35em]"],
    ["মুরগি", "pt-[0.4em]", "pb-[0.35em]"],
    ["big", "pt-[0.1em]", "pb-[0.18em]"],
    ["E", "pt-[0.1em]", "pb-0"],
  ])("makes room for what rises or hangs in %s", (word, top, bottom) => {
    const { container } = render(<KeyText text={`*${word}*`} />);

    expect(container.querySelector("mark")).toHaveClass(top, bottom);
  });

  it.each([
    ["This ball is *small*. That ball is *big*!", [".", "!"]],
    ["এই বলটি *ছোট*। ওই বলটি *বড়*?", ["।", "?"]],
    ["Is it *big*?! Yes, *big*, look.", ["?!", ","]],
    ["He said “it is *big*.” Then he left.", [".”"]],
  ])("keeps the punctuation after a chip on its line in %s", (text, marks) => {
    const { container } = render(<KeyText text={text} />);
    const chips = [...container.querySelectorAll("mark")];

    expect(chips.map((chip) => chip.nextSibling?.textContent)).toEqual(marks);
    for (const chip of chips) {
      expect(chip.parentElement).toHaveClass("whitespace-nowrap");
      // A long key part still wraps inside its own chip.
      expect(chip).toHaveClass("whitespace-normal");
    }
    expect(container.textContent).toBe(text.replaceAll("*", ""));
  });

  it("holds back only the punctuation, so the words after it still wrap", () => {
    const { container } = render(<KeyText text="The *big* ball." />);

    expect(container.querySelector("mark")?.parentElement).toBe(container);
    expect(container.textContent).toBe("The big ball.");
  });
});
