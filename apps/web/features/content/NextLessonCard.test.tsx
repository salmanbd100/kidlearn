import type { NextLessonResponse } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { NextLessonCard } from "./NextLessonCard";

const LESSON: NextLessonResponse = {
  id: "lesson_1",
  title: "Count 1 to 5",
  subjectId: "subject_maths",
  completed: false,
  thumbnail: null,
  thumbnailEmoji: null,
};

function renderCard(lesson: NextLessonResponse) {
  const onOpen = vi.fn();
  render(
    <Providers locale="en">
      <NextLessonCard
        lesson={lesson}
        mascotUrl="/dev/dolphin.svg"
        onOpen={onOpen}
      />
    </Providers>,
  );
  return onOpen;
}

describe("NextLessonCard", () => {
  beforeEach(resetI18nForTests);

  it("opens the next lesson in one tap", () => {
    const onOpen = renderCard(LESSON);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Play Count 1 to 5 — your next lesson",
      }),
    );

    expect(onOpen).toHaveBeenCalledWith("lesson_1");
  });

  it("celebrates and offers a replay once everything is finished", () => {
    renderCard({ ...LESSON, completed: true });

    const card = screen.getByRole("button", {
      name: "You finished them all! Play Count 1 to 5 again",
    });
    expect(card).toHaveTextContent("You finished them all!");
    expect(card).toHaveTextContent("Play again");
  });
});
