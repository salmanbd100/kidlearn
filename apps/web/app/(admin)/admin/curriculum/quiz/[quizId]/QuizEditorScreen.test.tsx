import type { AdminQuizDetail } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { QuizEditorScreen } from "./QuizEditorScreen";

const api = vi.hoisted(() => ({ fetchQuiz: vi.fn() }));

vi.mock("@/features/admin/api/editors-api", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/features/admin/api/editors-api")
  >()),
  fetchQuiz: api.fetchQuiz,
}));

it("opens a quiz from an API that does not send gradeLevels yet", async () => {
  const fromOlderApi: Omit<AdminQuizDetail, "gradeLevels"> = {
    id: "quiz-1",
    title: "Plants",
    status: "draft",
    questionCount: 0,
    questions: [],
    createdAt: "2026-12-28T00:00:00.000Z",
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
  api.fetchQuiz.mockResolvedValue({ ok: true, data: fromOlderApi });

  render(<QuizEditorScreen quizId="quiz-1" />);

  expect(await screen.findByText(/No lesson uses this quiz yet/)).toBeVisible();
});
