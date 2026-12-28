import {
  type AdminQuizQuestion,
  type QuizDifficulty,
  validMcqWithoutAudio,
} from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuizPoolSummary } from "./QuizPoolSummary";

function pool(...tiers: (QuizDifficulty | undefined)[]): AdminQuizQuestion[] {
  return tiers.map((difficulty, sortOrder) => ({
    id: `q${sortOrder}`,
    quizId: "quiz",
    format: "mcq",
    schemaVersion: 1,
    sortOrder,
    definition: { ...validMcqWithoutAudio, difficulty },
  }));
}

const warning = () => screen.queryByText(/the mix cannot adapt fully/);

describe("QuizPoolSummary", () => {
  it("counts the tiers and sizes the serve from the youngest class", () => {
    render(
      <QuizPoolSummary
        questions={pool(
          "easy",
          "easy",
          "easy",
          "medium",
          // Untagged counts as medium, as the server reads it.
          undefined,
          "medium",
          "hard",
          "hard",
        )}
        gradeLevels={["CLASS_3", "CLASS_1"]}
      />,
    );

    expect(
      screen.getByText(
        /Easy 3 · Medium 3 · Hard 2\. A Class 1 child is asked 5/,
      ),
    ).toBeInTheDocument();
    expect(warning()).toBeNull();
  });

  it("warns about each tier below the class's minimum", () => {
    render(
      <QuizPoolSummary
        questions={pool("easy", ...Array<undefined>(6).fill(undefined))}
        gradeLevels={["CLASS_1"]}
      />,
    );

    expect(warning()).toHaveTextContent("Fewer than 2 easy and hard questions");
  });

  it("does not warn when the child is asked every question anyway", () => {
    render(
      <QuizPoolSummary
        questions={pool("easy", "easy", "easy", "easy", "easy")}
        gradeLevels={["CLASS_1"]}
      />,
    );

    expect(screen.getByText(/asked all of these/)).toBeInTheDocument();
    expect(warning()).toBeNull();
  });

  it("says the serve size is unknown when no lesson uses the quiz", () => {
    render(<QuizPoolSummary questions={pool("hard")} gradeLevels={[]} />);

    expect(
      screen.getByText(/No lesson uses this quiz yet/),
    ).toBeInTheDocument();
    expect(warning()).toBeNull();
  });
});
