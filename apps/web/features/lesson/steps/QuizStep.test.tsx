import type { LessonDetailResponse } from "@kidlearn/types";
import { validMcq, validMcqWithHints } from "@kidlearn/types";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CORRECT_HOLD_MS,
  RETRY_HOLD_MS,
} from "@/features/quiz/use-question-feedback";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

/**
 * Owns what happens after the last question; the submission is stubbed at the network boundary, and
 * the child must never wait on it.
 */

const LESSON_ID = "33333333-3333-4333-8333-333333333333";
const QUIZ_ID = "44444444-4444-4444-8444-444444444444";

const progress = vi.hoisted(() => ({ submitQuizResponses: vi.fn() }));
vi.mock("@/shared/api/progress-api", () => progress);

const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(),
  isPlaying: false,
  muted: false,
  setMuted: vi.fn(),
}));

vi.mock("@/shared/components/AudioProvider", async () => {
  const actual = await vi.importActual<
    typeof import("@/shared/components/AudioProvider")
  >("@/shared/components/AudioProvider");
  return { ...actual, useAudio: () => audio };
});

const { QuizStep } = await import("./QuizStep");

function lessonWithQuiz(
  quiz: LessonDetailResponse["quiz"],
): LessonDetailResponse {
  return {
    id: LESSON_ID,
    slug: "letter-a-sounds",
    title: "The Letter A",
    subject: {
      id: "subject_bangla",
      slug: "bangla",
      name: "Bangla",
      sortOrder: 0,
      icon: "bangla",
      palette: { primary: "#2E7D32" },
      mascot: null,
    },
    locale: "en",
    introScript: "Hello!",
    introAudioUrl: null,
    assetFallbacks: {
      introAudioUrl: false,
    },
    explainer: null,
    activity: null,
    quiz,
    progress: null,
  };
}

const ONE_QUESTION = {
  id: QUIZ_ID,
  title: "Colours",
  questions: [
    {
      id: "q_1",
      format: "mcq" as const,
      schemaVersion: 1,
      sortOrder: 0,
      definition: validMcq,
    },
  ],
};

function renderStep(quiz: LessonDetailResponse["quiz"] = ONE_QUESTION) {
  const onComplete = vi.fn();

  render(
    <Providers locale="en">
      <QuizStep
        lesson={lessonWithQuiz(quiz)}
        onComplete={onComplete}
        locale="en"
      />
    </Providers>,
  );

  return { onComplete };
}

function answerTheQuiz() {
  fireEvent.click(screen.getByTestId("quiz-option-apple"));
  act(() => vi.advanceTimersByTime(CORRECT_HOLD_MS));
}

describe("QuizStep", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
    progress.submitQuizResponses.mockReset();
    progress.submitQuizResponses.mockResolvedValue({
      ok: true,
      data: {
        lessonId: LESSON_ID,
        score: 100,
        correctCount: 1,
        totalQuestions: 1,
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("posts the answers once the last question is done (FR-QUIZ-08)", () => {
    vi.useFakeTimers();
    renderStep();

    answerTheQuiz();

    // `isFirstAttemptCorrect` is absent from the wire shape: the server grades `answer` and reads
    // first-time success off `attempts` (`backend.md §8`).
    expect(progress.submitQuizResponses).toHaveBeenCalledWith(QUIZ_ID, [
      { questionId: "q_1", answer: "apple", attempts: 1 },
    ]);
  });

  it("posts the hints a child opened (FR-QUIZ-09)", () => {
    vi.useFakeTimers();
    renderStep({
      ...ONE_QUESTION,
      questions: ONE_QUESTION.questions.map((question) => ({
        ...question,
        definition: validMcqWithHints,
      })),
    });

    fireEvent.click(screen.getByTestId("quiz-option-run"));
    act(() => vi.advanceTimersByTime(RETRY_HOLD_MS));
    fireEvent.click(screen.getByRole("button", { name: "Hint" }));
    fireEvent.click(screen.getByTestId("quiz-option-ball"));
    act(() => vi.advanceTimersByTime(CORRECT_HOLD_MS));

    expect(progress.submitQuizResponses).toHaveBeenCalledWith(QUIZ_ID, [
      { questionId: "q_1", answer: "ball", attempts: 2, hintsUsed: 1 },
    ]);
  });

  it("shows the score screen without waiting for the server (FR-QUIZ-06)", () => {
    vi.useFakeTimers();
    progress.submitQuizResponses.mockReturnValue(new Promise(() => {}));
    renderStep();

    answerTheQuiz();

    expect(screen.getByTestId("quiz-score")).toBeInTheDocument();
  });

  it("celebrates and advances even when the submission fails", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    progress.submitQuizResponses.mockResolvedValue({
      ok: false,
      error: { code: "NETWORK_ERROR", message: "no" },
    });
    const { onComplete } = renderStep();

    answerTheQuiz();
    expect(screen.getByTestId("quiz-score")).toBeInTheDocument();

    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: "Yay!" }));

    // A lost row is a gap in a later report; a child stranded on a spinner is the lesson over.
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("quiz responses not recorded"),
    );
    warn.mockRestore();
  });

  it("advances from the score screen rather than straight from the quiz", () => {
    vi.useFakeTimers();
    const { onComplete } = renderStep();

    answerTheQuiz();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Yay!" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("moves on quietly when the lesson has no quiz", () => {
    const { onComplete } = renderStep(null);

    fireEvent.click(screen.getByRole("button", { name: "Let's go on!" }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(progress.submitQuizResponses).not.toHaveBeenCalled();
  });

  it("skips the celebration when no question could be asked at all", () => {
    const { onComplete } = renderStep({
      id: QUIZ_ID,
      title: "Colours",
      questions: [],
    });

    expect(screen.queryByTestId("quiz-score")).not.toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(progress.submitQuizResponses).not.toHaveBeenCalled();
  });
});
