"use client";

import type { QuizQuestionDefinition } from "@kidlearn/types";
import { readQuizQuestion, STORY_QUIZ_BOUNDS } from "@kidlearn/types";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kidlearn/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { QuizQuestionEditor } from "@/features/admin/editors/QuizQuestionEditor";
import {
  draftFromDefinition,
  emptyQuestionDraft,
} from "@/features/admin/editors/quiz-draft";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { FormSection } from "@/features/admin/ui/FormSection";
import type { QuestionItem } from "./story-draft";

/** The questions asked after the last page. They are saved with the story. */
export function StoryQuizFields({
  questions,
  isBusy,
  onEdit,
  onRemove,
}: {
  questions: readonly QuestionItem[];
  isBusy: boolean;
  /** Opens a question, or a new one when there is no key. */
  onEdit: (key: string | undefined) => void;
  onRemove: (key: string) => void;
}) {
  return (
    <FormSection
      title="Quiz after the story"
      hint={`Ask about what the story said: who, what, why, and what it teaches. ${STORY_QUIZ_BOUNDS.min} to ${STORY_QUIZ_BOUNDS.max} questions, or none: a story with fewer cannot be published. Without any, the story ends after its last page.`}
    >
      {questions.length === 0 ? null : (
        <ol className="flex flex-col gap-2">
          {questions.map(({ key, definition }, index) => (
            <li
              key={key}
              className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius) border border-border p-3"
            >
              <span className="min-w-0 flex-1 text-foreground text-sm">
                {index + 1}. {definition.prompt.en}
              </span>
              <span className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  aria-label={`Edit question ${index + 1}`}
                  onClick={() => onEdit(key)}
                >
                  Edit
                </Button>
                <ConfirmButton
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  aria-label={`Remove question ${index + 1}`}
                  title={`Remove question ${index + 1}?`}
                  description={`“${definition.prompt.en}” is cleared from this form, and gone for good once you save the story.`}
                  confirmLabel="Remove question"
                  onConfirm={() => onRemove(key)}
                >
                  Remove
                </ConfirmButton>
              </span>
            </li>
          ))}
        </ol>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="self-start"
        disabled={isBusy || questions.length >= STORY_QUIZ_BOUNDS.max}
        onClick={() => onEdit(undefined)}
      >
        <Plus aria-hidden="true" className="size-4!" />
        Add question
      </Button>
    </FormSection>
  );
}

/** Must sit outside the story's `<form>`: React passes a submit in here up to every form around it, portal or not. */
export function StoryQuestionDialog({
  definition,
  onSave,
  onClose,
}: {
  /** The question being edited, or `undefined` for a new one. */
  definition: QuizQuestionDefinition | undefined;
  onSave: (definition: QuizQuestionDefinition) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string>();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        size="xl"
        closeLabel="Close"
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader gutter="inset">
          <DialogTitle>
            {definition === undefined ? "New question" : "Edit question"}
          </DialogTitle>
          <DialogDescription>
            Write it in both languages. It is kept with the story when you save
            the story.
          </DialogDescription>
        </DialogHeader>
        <QuizQuestionEditor
          initial={
            definition === undefined
              ? emptyQuestionDraft("mcq")
              : draftFromDefinition(definition)
          }
          isBusy={false}
          error={error}
          onCancel={onClose}
          onSubmit={(payload) => {
            const parsed = readQuizQuestion(payload.definition);
            if (parsed.success) onSave(parsed.data);
            else setError("This question is not finished yet.");
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
