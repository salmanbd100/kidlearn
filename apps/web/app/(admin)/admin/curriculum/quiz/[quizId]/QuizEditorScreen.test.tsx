import { type AdminQuizDetail, validMcq } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { QuizEditorScreen } from "./QuizEditorScreen";

const api = vi.hoisted(() => ({
  fetchQuiz: vi.fn(),
  deleteQuestion: vi.fn(),
  fetchDeleteImpact: vi.fn(),
  deleteContent: vi.fn(),
}));
const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/admin/api/content-api", () => ({
  fetchDeleteImpact: api.fetchDeleteImpact,
  deleteContent: api.deleteContent,
}));

vi.mock("@/features/admin/api/editors-api", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/features/admin/api/editors-api")
  >()),
  fetchQuiz: api.fetchQuiz,
  deleteQuestion: api.deleteQuestion,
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

it("deletes a question only after the dialog is confirmed", async () => {
  const quiz: AdminQuizDetail = {
    id: "quiz-1",
    title: "Plants",
    status: "draft",
    gradeLevels: [],
    questionCount: 1,
    questions: [
      {
        id: "question-1",
        quizId: "quiz-1",
        schemaVersion: 1,
        sortOrder: 0,
        format: "mcq",
        definition: validMcq,
      },
    ],
    createdAt: "2026-12-28T00:00:00.000Z",
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
  api.fetchQuiz.mockResolvedValue({ ok: true, data: quiz });
  api.deleteQuestion.mockResolvedValue({ ok: true, data: {} });
  render(<QuizEditorScreen quizId="quiz-1" />);
  const remove = { name: "Remove question 1" };

  fireEvent.click(await screen.findByRole("button", remove));
  expect(
    screen.getByRole("alertdialog", { name: "Remove question 1?" }),
  ).toHaveTextContent(validMcq.prompt.en);
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(api.deleteQuestion).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", remove));
  fireEvent.click(screen.getByRole("button", { name: "Remove question" }));
  await waitFor(() =>
    expect(api.deleteQuestion).toHaveBeenCalledExactlyOnceWith(
      "quiz-1",
      "question-1",
    ),
  );
});

it("goes back to the curriculum once the quiz is deleted", async () => {
  const quiz: AdminQuizDetail = {
    id: "quiz-1",
    title: "Plants",
    status: "published",
    gradeLevels: [],
    questionCount: 0,
    questions: [],
    createdAt: "2026-12-28T00:00:00.000Z",
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
  api.fetchQuiz.mockResolvedValue({ ok: true, data: quiz });
  api.fetchDeleteImpact.mockResolvedValue({
    ok: true,
    data: { topicCount: 0, lessonCount: 0, childCount: 2 },
  });
  api.deleteContent.mockResolvedValue({ ok: true, data: { id: "quiz-1" } });
  render(<QuizEditorScreen quizId="quiz-1" />);

  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = screen.getByRole("button", { name: "Delete for good" });
  await waitFor(() => expect(confirm).toBeEnabled());
  expect(screen.getByRole("alertdialog")).toHaveTextContent(
    "The quiz answers of 2 children are erased too",
  );
  fireEvent.click(confirm);

  await waitFor(() =>
    expect(push).toHaveBeenCalledExactlyOnceWith(ADMIN_ROUTES.curriculum),
  );
  expect(api.deleteContent).toHaveBeenCalledExactlyOnceWith(
    "quizzes",
    "quiz-1",
  );
});

it("keeps an open question form when Escape is pressed", async () => {
  const quiz: AdminQuizDetail = {
    id: "quiz-1",
    title: "Plants",
    status: "draft",
    gradeLevels: [],
    questionCount: 0,
    questions: [],
    createdAt: "2026-12-28T00:00:00.000Z",
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
  api.fetchQuiz.mockResolvedValue({ ok: true, data: quiz });
  render(<QuizEditorScreen quizId="quiz-1" />);
  fireEvent.click(
    (await screen.findAllByRole("button", { name: /question/i }))[0],
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();

  fireEvent.keyDown(document.body, { key: "Escape" });

  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
