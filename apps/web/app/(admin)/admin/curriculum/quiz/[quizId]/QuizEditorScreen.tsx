"use client";

import type {
  AdminQuizDetail,
  AdminQuizQuestion,
  ContentStatusValue,
} from "@kidlearn/types";
import { DEFAULT_QUIZ_DIFFICULTY, isContentEditable } from "@kidlearn/types";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kidlearn/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { deleteContent } from "@/features/admin/api/content-api";
import {
  createQuestion,
  deleteQuestion,
  fetchQuiz,
  replaceQuestion,
  transitionEditorContent,
} from "@/features/admin/api/editors-api";
import { QuizPoolSummary } from "@/features/admin/editors/QuizPoolSummary";
import { QuizQuestionEditor } from "@/features/admin/editors/QuizQuestionEditor";
import {
  draftFromDefinition,
  emptyQuestionDraft,
  type QuestionDraft,
} from "@/features/admin/editors/quiz-draft";
import { DeleteContentButton } from "@/features/admin/review/DeleteContentButton";
import {
  TRANSITION_NOTICES,
  TransitionButtons,
} from "@/features/admin/review/TransitionButtons";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { DIFFICULTY_LABELS } from "@/features/admin/ui/admin-labels";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { StatusChip } from "@/features/admin/ui/StatusChip";
import { LoadingState } from "@/shared/components/LoadingState";

function hintCountLabel(count: number): string {
  if (count === 0) return "no hints";
  return count === 1 ? "1 hint" : `${count} hints`;
}

type DialogState =
  | { kind: "closed" }
  | { kind: "new"; draft: QuestionDraft }
  | { kind: "edit"; question: AdminQuizQuestion; draft: QuestionDraft };

export interface QuizEditorScreenProps {
  quizId: string;
}

export function QuizEditorScreen({ quizId }: QuizEditorScreenProps) {
  const router = useRouter();
  const [quiz, setQuiz] = useState<AdminQuizDetail>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [dialog, setDialog] = useState<DialogState>({ kind: "closed" });
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    const result = await fetchQuiz(quizId);
    if (!result.ok) {
      setStatus("error");
      return;
    }
    setQuiz(result.data);
    setStatus("ready");
  }, [quizId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (status === "loading") {
    return <LoadingState label="Loading…" />;
  }
  if (status === "error" || quiz === undefined) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-semibold text-foreground text-xl">Quiz</h1>
        <p className="text-muted-foreground text-sm">
          That quiz could not be loaded.
        </p>
        <Button asChild variant="outline">
          <Link href={ADMIN_ROUTES.curriculum}>Back to curriculum</Link>
        </Button>
      </div>
    );
  }

  const isEditable = isContentEditable(quiz.status);

  async function run(
    action: () => Promise<{ ok: boolean; error?: { message: string } }>,
    successNotice: string,
  ): Promise<boolean> {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result = await action();
    if (!result.ok) {
      setError(result.error?.message ?? "That did not work.");
      setIsBusy(false);
      return false;
    }

    await load();
    setNotice(successNotice);
    setIsBusy(false);
    return true;
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="font-semibold text-foreground text-xl">
              {quiz.title ?? "Untitled quiz"}
            </h1>
            <StatusChip status={quiz.status} />
          </div>
          <p className="text-muted-foreground text-xs">
            {quiz.questionCount} question
            {quiz.questionCount === 1 ? "" : "s"} in the pool.
          </p>
          <QuizPoolSummary
            questions={quiz.questions}
            // Absent, whatever the type says, while the web is live ahead of an API from before spec 48 Phase B.
            gradeLevels={quiz.gradeLevels ?? []}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost">
            <Link href={ADMIN_ROUTES.curriculum}>Back</Link>
          </Button>

          <Button
            type="button"
            disabled={!isEditable || isBusy}
            onClick={() => {
              setNotice(undefined);
              setError(undefined);
              setDialog({ kind: "new", draft: emptyQuestionDraft("mcq") });
            }}
          >
            Add question
          </Button>
        </div>
      </header>

      {isEditable ? null : (
        <p className="text-muted-foreground text-xs">
          This quiz is published, so its questions cannot be changed. Move it
          back to draft first.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <TransitionButtons
          status={quiz.status}
          isBusy={isBusy}
          onTransition={(to) => void handleTransition(to)}
        />
        <DeleteContentButton
          resource="quizzes"
          id={quizId}
          itemLabel={quiz.title ? `“${quiz.title}”` : "this quiz"}
          status={quiz.status}
          isBusy={isBusy}
          onDelete={() => void handleDelete()}
        />
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-(--radius) border border-border bg-muted px-3 py-2 text-foreground text-sm"
        >
          {notice}
        </p>
      ) : null}

      {error && dialog.kind === "closed" ? (
        <p
          role="alert"
          className="rounded-(--radius) border border-destructive bg-destructive/10 px-3 py-2 text-destructive text-sm"
        >
          {error}
        </p>
      ) : null}

      {quiz.questions.length === 0 ? (
        <p className="text-muted-foreground text-sm">No questions yet.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {quiz.questions.map((question, index) => (
            <li
              key={question.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius) border border-border bg-card p-3"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate font-medium text-card-foreground text-sm">
                  {index + 1}. {question.definition.prompt.en}
                </span>
                <span className="text-muted-foreground text-xs">
                  {question.format} ·{" "}
                  {
                    DIFFICULTY_LABELS[
                      question.definition.difficulty ?? DEFAULT_QUIZ_DIFFICULTY
                    ]
                  }{" "}
                  · {hintCountLabel(question.definition.hints?.length ?? 0)}
                </span>
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!isEditable || isBusy}
                  onClick={() => {
                    setNotice(undefined);
                    setError(undefined);
                    setDialog({
                      kind: "edit",
                      question,
                      draft: draftFromDefinition(question.definition),
                    });
                  }}
                >
                  Edit
                </Button>
                <ConfirmButton
                  variant="ghost"
                  size="sm"
                  disabled={!isEditable || isBusy}
                  aria-label={`Remove question ${index + 1}`}
                  title={`Remove question ${index + 1}?`}
                  description={`“${question.definition.prompt.en}” is deleted from this quiz straight away, with its answers and hints. This cannot be undone.`}
                  confirmLabel="Remove question"
                  onConfirm={() =>
                    void run(
                      () => deleteQuestion(quizId, question.id),
                      "Question removed; the rest were renumbered.",
                    )
                  }
                >
                  Remove
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ol>
      )}

      <Dialog
        open={dialog.kind !== "closed"}
        onOpenChange={(open) => {
          if (!open) setDialog({ kind: "closed" });
        }}
      >
        <DialogContent
          size="xl"
          closeLabel="Close"
          // A stray click outside, or Escape, would throw away the whole question.
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
        >
          {dialog.kind === "closed" ? null : (
            <>
              <DialogHeader gutter="inset">
                <DialogTitle>
                  {dialog.kind === "new" ? "New question" : "Edit question"}
                </DialogTitle>
                <DialogDescription>
                  Write it in both languages. The preview shows what a child
                  will see.
                </DialogDescription>
              </DialogHeader>

              <QuizQuestionEditor
                // Keyed so a different question remounts the form.
                key={dialog.kind === "edit" ? dialog.question.id : "new"}
                initial={dialog.draft}
                isBusy={isBusy}
                error={error}
                onCancel={() => setDialog({ kind: "closed" })}
                onSubmit={(payload) => void submit(payload)}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  async function submit(payload: {
    format: AdminQuizQuestion["format"];
    definition: unknown;
  }) {
    const succeeded =
      dialog.kind === "edit"
        ? await run(
            () => replaceQuestion(quizId, dialog.question.id, payload),
            "Question saved.",
          )
        : await run(
            () => createQuestion(quizId, payload),
            "Question added at the end.",
          );

    if (succeeded) setDialog({ kind: "closed" });
  }

  async function handleTransition(to: ContentStatusValue) {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result = await transitionEditorContent("quizzes", quizId, to);
    await load();
    if (result.ok) setNotice(TRANSITION_NOTICES[to]);
    else setError(result.error.message);
    setIsBusy(false);
  }

  async function handleDelete() {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result = await deleteContent("quizzes", quizId);
    if (result.ok) {
      router.push(ADMIN_ROUTES.curriculum);
      return;
    }
    setError(result.error.message);
    setIsBusy(false);
  }
}
