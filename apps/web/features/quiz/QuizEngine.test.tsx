import {
  invalidMcqBadCorrectId,
  invalidQuizUnknownType,
  validDragAnswer,
  validMatchPair,
  validMcq,
  validMcqWithHints,
  validPictureSelect,
} from "@kidlearn/types";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { QuizEngine } from "./QuizEngine";
import type { QuizAnswerRecord } from "./types";
import { CORRECT_HOLD_MS, RETRY_HOLD_MS } from "./use-question-feedback";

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

const readAloud = vi.hoisted(() => ({ isOn: true }));
vi.mock("@/features/children/active-child", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/children/active-child")
  >("@/features/children/active-child");
  return { ...actual, useReadAloud: () => readAloud.isOn };
});

function renderEngine(
  questions: readonly { id: string; definition: unknown }[],
  locale: "en" | "bn" = "en",
) {
  const onFinish = vi.fn<(records: readonly QuizAnswerRecord[]) => void>();

  render(
    <Providers locale={locale}>
      <QuizEngine
        quizId="quiz_1"
        questions={questions}
        locale={locale}
        onFinish={onFinish}
      />
    </Providers>,
  );

  return onFinish;
}

const twoQuestions = [
  { id: "q1", definition: validMcq },
  { id: "q2", definition: validPictureSelect },
];

function tap(optionId: string) {
  fireEvent.click(screen.getByTestId(`quiz-option-${optionId}`));
}

function settle() {
  act(() => vi.advanceTimersByTime(CORRECT_HOLD_MS));
}

describe("QuizEngine", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
    readAloud.isOn = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("parse and dispatch (FR-QUIZ-07)", () => {
    it("asks one question at a time, in the order it was given them", () => {
      vi.useFakeTimers();
      renderEngine(twoQuestions);

      expect(screen.getByTestId("quiz-mcq")).toBeInTheDocument();
      expect(
        screen.queryByTestId("quiz-picture-select"),
      ).not.toBeInTheDocument();

      tap("apple");
      settle();

      expect(screen.getByTestId("quiz-picture-select")).toBeInTheDocument();
      expect(screen.queryByTestId("quiz-mcq")).not.toBeInTheDocument();
    });

    it("draws the thing a question is about on its own, with its name", () => {
      renderEngine([
        {
          id: "q_door",
          definition: {
            ...validMcq,
            prompt: { en: "What shape is this: 🚪 Door?", bn: "🚪 দরজা?" },
          },
        },
      ]);

      expect(screen.getByText("What shape is this?")).toBeInTheDocument();
      expect(screen.getByTestId("question-picture")).toHaveTextContent(
        "🚪Door",
      );
    });

    it("draws the groups a sum joins, with no total read out", () => {
      renderEngine([
        {
          id: "q_birds",
          definition: {
            ...validMcq,
            prompt: { en: "How many now: 🐦🐦 + 🐦🐦🐦?", bn: "এখন কয়টি?" },
          },
        },
      ]);

      expect(screen.getByText("How many now?")).toBeInTheDocument();
      const groups = screen.getByTestId("question-groups");
      expect(groups).toHaveTextContent("🐦🐦+🐦🐦🐦");
      expect(groups).not.toHaveAttribute("aria-label");
    });

    it("moves focus to the next question's prompt, not back to the top of the page", () => {
      vi.useFakeTimers();
      renderEngine(twoQuestions);

      const apple = screen.getByTestId("quiz-option-apple");
      apple.focus();
      tap("apple");
      settle();

      expect(
        screen.getByText(validPictureSelect.prompt.en, { selector: "p" })
          .parentElement,
      ).toHaveFocus();
    });

    it("skips a malformed question rather than trapping the child", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      renderEngine([
        { id: "broken", definition: invalidMcqBadCorrectId },
        { id: "q1", definition: validMcq },
      ]);

      expect(screen.getByTestId("quiz-mcq")).toBeInTheDocument();
      expect(screen.getByTestId("quiz-progress-fruit").children).toHaveLength(
        1,
      );
      expect(error).toHaveBeenCalled();
      error.mockRestore();
    });

    it("asks a question carrying a field this bundle does not know", () => {
      // Content from a newer deploy reaching an older bundle.
      renderEngine([
        { id: "q1", definition: { ...validMcq, difficulty: "easy" } },
      ]);

      expect(screen.getByTestId("quiz-mcq")).toBeInTheDocument();
      expect(screen.getByTestId("quiz-progress-fruit").children).toHaveLength(
        1,
      );
    });

    it.each([
      ["mcq", validMcq, "quiz-mcq"],
      ["picture_select", validPictureSelect, "quiz-picture-select"],
      ["match_pair", validMatchPair, "quiz-match-pair"],
      ["drag_answer", validDragAnswer, "quiz-drag-answer"],
    ])(
      "renders a %s question from its payload",
      (_type, definition, testId) => {
        renderEngine([{ id: "q1", definition }]);

        expect(screen.getByTestId(testId)).toBeInTheDocument();
      },
    );

    it("finishes with nothing when no question can be asked", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const onFinish = renderEngine([
        { id: "broken", definition: invalidQuizUnknownType },
      ]);

      expect(onFinish).toHaveBeenCalledWith([]);
      expect(screen.queryByTestId("quiz-engine")).not.toBeInTheDocument();
      error.mockRestore();
    });
  });

  describe("question audio (FR-QUIZ-05)", () => {
    it("stays quiet on arrival with read-aloud off, until the speaker is tapped", () => {
      readAloud.isOn = false;
      renderEngine(twoQuestions);

      expect(audio.play).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Read it to me" }));
      expect(audio.play).toHaveBeenCalledWith(
        validMcq.promptAudio?.en.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("renders a question with no audio, with the speaker hidden", () => {
      const { promptAudio: _omitted, ...silentMcq } = validMcq;
      renderEngine([{ id: "q1", definition: silentMcq }]);

      expect(screen.getByText(validMcq.prompt.en)).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Read it to me" }),
      ).toBeNull();
      expect(audio.play).not.toHaveBeenCalled();
    });

    it("speaks the question on arrival without waiting for a tap", () => {
      renderEngine(twoQuestions);

      expect(audio.play).toHaveBeenCalledWith(
        validMcq.promptAudio?.en.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("speaks the child's own locale, not English", () => {
      renderEngine(twoQuestions, "bn");

      expect(audio.play).toHaveBeenCalledWith(
        validMcq.promptAudio?.bn.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("speaks again on every question, not just the first", () => {
      vi.useFakeTimers();
      renderEngine(twoQuestions);

      tap("apple");
      settle();

      expect(audio.play).toHaveBeenCalledWith(
        validPictureSelect.promptAudio?.en.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("replays the question from a control the child can hit", () => {
      renderEngine(twoQuestions);
      audio.play.mockClear();

      fireEvent.click(screen.getByRole("button", { name: "Read it to me" }));

      expect(audio.play).toHaveBeenCalledWith(
        validMcq.promptAudio?.en.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("shows the question's words alongside the voice", () => {
      renderEngine(twoQuestions);

      expect(screen.getByText(validMcq.prompt.en)).toBeInTheDocument();
    });
  });

  describe("the records it hands over", () => {
    it("reports one record per question, first-time-right marked correct", () => {
      vi.useFakeTimers();
      const onFinish = renderEngine(twoQuestions);

      tap("apple");
      settle();
      tap("triangle");
      settle();

      expect(onFinish).toHaveBeenCalledTimes(1);
      expect(onFinish).toHaveBeenCalledWith([
        {
          questionId: "q1",
          answer: "apple",
          isFirstAttemptCorrect: true,
          attempts: 1,
          hintsUsed: 0,
        },
        {
          questionId: "q2",
          answer: "triangle",
          isFirstAttemptCorrect: true,
          attempts: 1,
          hintsUsed: 0,
        },
      ]);
    });

    it("marks a wrong-then-right question incorrect, with both attempts", () => {
      vi.useFakeTimers();
      const onFinish = renderEngine([{ id: "q1", definition: validMcq }]);

      tap("leaf");
      act(() => vi.advanceTimersByTime(RETRY_HOLD_MS));
      tap("apple");
      settle();

      expect(onFinish).toHaveBeenCalledWith([
        {
          questionId: "q1",
          answer: "apple",
          isFirstAttemptCorrect: false,
          attempts: 2,
          hintsUsed: 0,
        },
      ]);
    });

    it("stays on the question until it is answered correctly", () => {
      vi.useFakeTimers();
      const onFinish = renderEngine([{ id: "q1", definition: validMcq }]);

      tap("leaf");
      act(() => vi.advanceTimersByTime(RETRY_HOLD_MS));
      tap("sky");
      act(() => vi.advanceTimersByTime(RETRY_HOLD_MS));

      expect(screen.getByTestId("quiz-mcq")).toBeInTheDocument();
      expect(onFinish).not.toHaveBeenCalled();
    });
  });

  describe("hints (FR-QUIZ-09)", () => {
    const [first, second] = validMcqWithHints.hints ?? [];
    const hinted = [{ id: "q1", definition: validMcqWithHints }];
    const right = validMcqWithHints.correctOptionId;
    const wrong =
      validMcqWithHints.options.find(({ id }) => id !== right)?.id ?? "";
    const hintButton = () => screen.queryByRole("button", { name: "Hint" });
    const moreButton = () =>
      screen.queryByRole("button", { name: "Another hint" });

    function miss() {
      tap(wrong);
      act(() => vi.advanceTimersByTime(RETRY_HOLD_MS));
    }

    beforeEach(() => vi.useFakeTimers());

    it("offers no hint before a wrong attempt, nor to a child right first time", () => {
      renderEngine(hinted);
      expect(hintButton()).toBeNull();

      tap(right);

      expect(hintButton()).toBeNull();
    });

    it("offers none on a question that has none", () => {
      renderEngine([{ id: "q1", definition: validMcq }]);
      tap("leaf");

      expect(hintButton()).toBeNull();
    });

    it("reveals the hints one at a time, in order, then takes the control away", () => {
      renderEngine(hinted);
      miss();
      expect(screen.queryByText(first?.en ?? "")).toBeNull();

      fireEvent.click(hintButton() as HTMLElement);
      expect(screen.getByText(first?.en ?? "")).toBeInTheDocument();
      expect(screen.queryByText(second?.en ?? "")).toBeNull();

      const more = moreButton() as HTMLElement;
      more.focus();
      fireEvent.click(more);
      expect(screen.getByText(first?.en ?? "")).toBeInTheDocument();
      expect(screen.getByText(second?.en ?? "")).toBeInTheDocument();
      expect(moreButton()).toBeNull();
      expect(screen.getByTestId("quiz-hints")).toHaveFocus();
    });

    it("keeps the live region in place before the first hint, and brings each hint into view", () => {
      const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
      renderEngine(hinted);
      miss();

      const list = screen.getByTestId("quiz-hints");
      expect(list).toBeEmptyDOMElement();
      expect(list).toHaveAttribute("aria-live", "polite");
      expect(list).not.toHaveClass("empty:hidden");
      expect(scrollIntoView).not.toHaveBeenCalled();

      fireEvent.click(hintButton() as HTMLElement);

      expect(screen.getByTestId("quiz-hints")).toBe(list);
      expect(scrollIntoView.mock.contexts).toEqual([list.lastElementChild]);
      scrollIntoView.mockRestore();
    });

    it.each([
      [
        "match_pair",
        validMatchPair,
        ["quiz-pair-card-dog", "quiz-pair-card-meow"],
      ],
      [
        "drag_answer",
        validDragAnswer,
        ["quiz-drag-option-green", "quiz-drag-blank"],
      ],
      ["picture_select", validPictureSelect, ["quiz-option-circle"]],
    ])("offers the hints on a missed %s too", (_type, definition, taps) => {
      renderEngine([
        {
          id: "q1",
          definition: { ...definition, hints: validMcqWithHints.hints },
        },
      ]);
      expect(hintButton()).toBeNull();

      for (const testId of taps) fireEvent.click(screen.getByTestId(testId));
      act(() => vi.advanceTimersByTime(RETRY_HOLD_MS));
      fireEvent.click(hintButton() as HTMLElement);

      expect(screen.getByText(first?.en ?? "")).toBeInTheDocument();
    });

    it("shows the hint in the child's language", () => {
      renderEngine(hinted, "bn");
      miss();
      fireEvent.click(screen.getByRole("button", { name: "সূত্র" }));

      expect(screen.getByText(first?.bn ?? "")).toBeInTheDocument();
    });

    it("lets the child answer without opening one, and reports none used", () => {
      const onFinish = renderEngine(hinted);
      miss();
      tap(right);
      settle();

      expect(onFinish).toHaveBeenCalledWith([
        expect.objectContaining({ attempts: 2, hintsUsed: 0 }),
      ]);
    });

    it("reports the hints opened, and starts the next question with none", () => {
      const onFinish = renderEngine([
        ...hinted,
        { id: "q2", definition: validMcqWithHints },
      ]);
      miss();
      fireEvent.click(hintButton() as HTMLElement);
      tap(right);
      settle();

      expect(hintButton()).toBeNull();
      expect(screen.queryByText(first?.en ?? "")).toBeNull();

      tap(right);
      settle();
      expect(onFinish).toHaveBeenCalledWith([
        expect.objectContaining({ questionId: "q1", hintsUsed: 1 }),
        expect.objectContaining({ questionId: "q2", hintsUsed: 0 }),
      ]);
    });
  });

  describe("the progress strip", () => {
    it("shows one fruit per question and moves it along", () => {
      vi.useFakeTimers();
      renderEngine(twoQuestions);

      const fruit = () =>
        Array.from(screen.getByTestId("quiz-progress-fruit").children).map(
          (item) => item.getAttribute("data-state"),
        );

      expect(fruit()).toEqual(["current", "todo"]);

      tap("apple");
      settle();

      expect(fruit()).toEqual(["done", "current"]);
    });
  });
});
