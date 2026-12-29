import type { HomeSubjectResponse } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { SubjectCard } from "./SubjectCard";

// Styling must trace back to `subject.palette` and `subject.icon`, never a branch on `subject.slug`.

const BANGLA: HomeSubjectResponse = {
  id: "subject_bangla",
  slug: "bangla",
  name: "Bangla",
  sortOrder: 0,
  icon: "bangla",
  palette: { primary: "#2E7D32", secondary: "#FDD835", bg: "#E8F5E9" },
  mascot: null,
  lessonsTotal: 5,
  lessonsDone: 2,
};

function renderCard(
  subject: HomeSubjectResponse = BANGLA,
  onPress = vi.fn(),
): { onPress: () => void } {
  render(
    <Providers locale="en">
      <SubjectCard subject={subject} gradeLevel="CLASS_1" onPress={onPress} />
    </Providers>,
  );
  return { onPress };
}

const accentOf = (name: string) =>
  screen
    .getByRole("button", { name })
    .querySelector("svg")
    ?.style.getPropertyValue("--art-accent");

describe("SubjectCard", () => {
  beforeEach(resetI18nForTests);

  it("takes its accent from the palette the API sent", () => {
    renderCard();

    expect(accentOf("Go to Bangla — 2 of 5 done")).toContain("#2E7D32");
  });

  it("renders a subject it has never heard of", () => {
    // Adding Music must be a database row, not a code change.
    renderCard({
      id: "subject_music",
      slug: "music",
      name: "Music",
      sortOrder: 6,
      icon: "book",
      palette: { primary: "#1A237E", secondary: "#7E57C2" },
      mascot: null,
      lessonsTotal: 5,
      lessonsDone: 2,
    });

    expect(accentOf("Go to Music — 2 of 5 done")).toContain("#1A237E");
  });

  it("opens the subject when tapped", () => {
    const { onPress } = renderCard();

    fireEvent.click(
      screen.getByRole("button", { name: "Go to Bangla — 2 of 5 done" }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("names the subject in the child's language", () => {
    render(
      <Providers locale="bn">
        <SubjectCard
          subject={{ ...BANGLA, name: "বাংলা" }}
          gradeLevel="CLASS_1"
          onPress={vi.fn()}
        />
      </Providers>,
    );

    // The name itself is resolved server-side to the child's locale; the label
    // template around it is the part i18next owns.
    expect(
      screen.getByRole("button", { name: "বাংলা-এ যাও — ৫টির মধ্যে ২টি শেষ" }),
    ).toBeInTheDocument();
  });

  it("draws the picture the subject names", () => {
    renderCard();

    expect(screen.getByText("অ")).toBeInTheDocument();
  });

  it("ticks off one mark for each finished lesson", () => {
    renderCard();

    expect(screen.getAllByTestId("progress-done")).toHaveLength(2);
  });

  it("shows a bar once there are too many lessons to count", () => {
    renderCard({ ...BANGLA, lessonsTotal: 20, lessonsDone: 5 });

    expect(screen.queryAllByTestId("progress-done")).toHaveLength(0);
    expect(screen.getByTestId("progress-bar").firstElementChild).toHaveStyle({
      transform: "scaleX(0.25)",
    });
    expect(screen.getByText("5 of 20 done")).toBeInTheDocument();
  });

  it("says a subject with no lessons is coming soon, and is not a button", () => {
    renderCard({ ...BANGLA, lessonsTotal: 0, lessonsDone: 0 });

    expect(screen.getByText("Coming soon")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
