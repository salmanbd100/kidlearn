import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { QuizScoreScreen } from "./QuizScoreScreen";
import type { QuizAnswerRecord } from "./types";

const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(),
  isPlaying: false,
  muted: false,
  setMuted: vi.fn(),
}));

const effects = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock("@/shared/components/SoundEffects", async (importActual) => ({
  ...(await importActual<typeof import("@/shared/components/SoundEffects")>()),
  useSoundEffect: () => effects.play,
}));

vi.mock("@/shared/components/AudioProvider", async () => {
  const actual = await vi.importActual<
    typeof import("@/shared/components/AudioProvider")
  >("@/shared/components/AudioProvider");
  return { ...actual, useAudio: () => audio };
});

function record(questionId: string, isCorrect: boolean): QuizAnswerRecord {
  return {
    questionId,
    answer: "apple",
    isFirstAttemptCorrect: isCorrect,
    attempts: isCorrect ? 1 : 2,
    hintsUsed: 0,
  };
}

function renderScreen(records: readonly QuizAnswerRecord[]) {
  const onDone = vi.fn();

  render(
    <Providers locale="en">
      <QuizScoreScreen records={records} onDone={onDone} />
    </Providers>,
  );

  return { onDone };
}

const TWO_OF_THREE = [
  record("q1", true),
  record("q2", false),
  record("q3", true),
];

describe("QuizScoreScreen", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
  });

  it("fills one star per first-try-correct answer (FR-QUIZ-06)", () => {
    renderScreen(TWO_OF_THREE);

    expect(screen.getAllByTestId("quiz-score-star")).toHaveLength(2);
  });

  it("gives the rest a sparkle, never an empty slot", () => {
    renderScreen(TWO_OF_THREE);

    // An unfilled outline is a mark against a four-year-old: questions needing a second go still
    // shine.
    expect(screen.getAllByTestId("quiz-score-sparkle")).toHaveLength(1);
  });

  it("shows one mark per question and no more", () => {
    renderScreen(TWO_OF_THREE);

    expect(screen.getByTestId("quiz-score-stars").children).toHaveLength(3);
  });

  it("celebrates just as loudly when nothing was right first time", () => {
    renderScreen([record("q1", false), record("q2", false)]);

    expect(screen.getByTestId("quiz-score")).toHaveTextContent("You did it!");
    expect(screen.getAllByTestId("quiz-score-sparkle")).toHaveLength(2);
    expect(screen.queryAllByTestId("quiz-score-star")).toHaveLength(0);
  });

  it("plays praise however it went", () => {
    renderScreen([record("q1", false)]);

    expect(effects.play).toHaveBeenCalledWith("win");
  });

  it("ends the last question's clip, so the fanfare is heard alone", () => {
    audio.stop.mockClear();
    renderScreen(TWO_OF_THREE);

    expect(audio.stop).toHaveBeenCalled();
  });

  it("shows no number, percentage or grade anywhere", () => {
    renderScreen(TWO_OF_THREE);

    const text = screen.getByTestId("quiz-score").textContent ?? "";
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/%|score|out of/i);
  });

  it("advances the lesson when the child taps the button", () => {
    const { onDone } = renderScreen(TWO_OF_THREE);

    fireEvent.click(screen.getByRole("button", { name: "Yay!" }));

    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
