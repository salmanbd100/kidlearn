import { SUBJECT_ICONS, type SubjectIcon } from "@kidlearn/types";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { subjectAccentStyle } from "./colours";
import { PLACES } from "./places";
import { SUBJECT_DRAWINGS, SubjectArt } from "./SubjectArt";

const EVERY_CLASS = Object.keys(PLACES) as (keyof typeof PLACES)[];
const CLASS_3_TO_5 = EVERY_CLASS.slice(2);

// Kept by hand to match `packages/db/prisma/curriculum.ts`, which `apps/web` may not import: a class added there needs its
// line here and its drawing. `book` is the undrawn default.
const TAUGHT_IN: Record<Exclude<SubjectIcon, "book">, typeof EVERY_CLASS> = {
  bangla: EVERY_CLASS,
  english: EVERY_CLASS,
  numbers: EVERY_CLASS,
  science: CLASS_3_TO_5,
  globe: CLASS_3_TO_5,
  idea: EVERY_CLASS,
};

function drawingOf(
  icon: SubjectIcon,
  gradeLevel: (typeof EVERY_CLASS)[number],
) {
  const { container, unmount } = render(
    <SubjectArt
      icon={icon}
      gradeLevel={gradeLevel}
      palette={{ primary: "#2E7D32" }}
    />,
  );
  const markup = container.querySelector("svg")?.innerHTML;
  unmount();
  return markup;
}

describe("SubjectArt", () => {
  it.each(
    Object.entries(TAUGHT_IN) as [keyof typeof TAUGHT_IN, typeof EVERY_CLASS][],
  )("has a drawing of %s for every class it is taught in", (icon, classes) => {
    expect(Object.keys(SUBJECT_DRAWINGS[icon])).toEqual(classes);
  });

  it("never shows the same picture on two cards", () => {
    const drawings = SUBJECT_ICONS.flatMap((icon) =>
      EVERY_CLASS.filter((grade) => SUBJECT_DRAWINGS[icon][grade]).map(
        (grade) => drawingOf(icon, grade),
      ),
    );

    expect(drawings).toHaveLength(26);
    expect(new Set(drawings).size).toBe(drawings.length);
  });

  it("puts the plain icon in the class's place when nothing is drawn yet", () => {
    const { container } = render(
      <SubjectArt
        icon="science"
        gradeLevel="CLASS_1"
        palette={{ primary: "#2E7D32" }}
      />,
    );

    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(drawingOf("science", "CLASS_1")).toBe(drawingOf("book", "CLASS_1"));
  });

  it("paints with one accent, taken from the subject's own colour", () => {
    const { container } = render(
      <SubjectArt
        icon="bangla"
        gradeLevel="CLASS_1"
        palette={{ primary: "#2E7D32" }}
      />,
    );

    expect(
      container.querySelector("svg")?.style.getPropertyValue("--art-accent"),
    ).toContain("#2E7D32");
  });

  it("still paints a subject that has no colours yet", () => {
    const style = subjectAccentStyle({});

    expect(JSON.stringify(style)).not.toContain("undefined");
  });

  it("stays out of the accessible name", () => {
    const { container } = render(
      <SubjectArt
        icon="bangla"
        gradeLevel="CLASS_1"
        palette={{ primary: "#2E7D32" }}
      />,
    );

    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });
});
