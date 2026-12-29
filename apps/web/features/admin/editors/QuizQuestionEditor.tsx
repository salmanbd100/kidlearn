"use client";

import type { Locale, QuizQuestionType } from "@kidlearn/types";
import {
  DEFAULT_QUIZ_DIFFICULTY,
  LOCALES,
  QUIZ_DIFFICULTIES,
  QUIZ_QUESTION_SCHEMAS,
  QUIZ_QUESTION_TYPES,
} from "@kidlearn/types";
import {
  Button,
  cn,
  Input,
  Label,
  SelectMenu,
  SelectMenuContent,
  SelectMenuItem,
  SelectMenuTrigger,
  Textarea,
  ThemeScope,
} from "@kidlearn/ui";
import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { AdminFilterChip } from "@/features/admin/ui/AdminFilterChip";
import {
  DIFFICULTY_LABELS,
  LOCALE_LABELS,
} from "@/features/admin/ui/admin-labels";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { FormDisclosure } from "@/features/admin/ui/FormDisclosure";
import { FormFooter } from "@/features/admin/ui/FormFooter";
import { FormSection, LocalePair } from "@/features/admin/ui/FormSection";
import { optionValue } from "@/features/admin/ui/select-option";
import { QuizEngine } from "@/features/quiz/QuizEngine";
import { MediaPicker } from "../media/MediaPicker";
import { type IssueMap, toIssueMap } from "./payload-issues";
import {
  compileQuestion,
  emptyQuestionDraft,
  knownQuestionPaths,
  MAXIMUM_OPTIONS,
  MINIMUM_OPTIONS,
  nextOption,
  type OptionDraft,
  type QuestionDraft,
} from "./quiz-draft";

const FORMAT_LABELS: Record<QuizQuestionType, string> = {
  mcq: "Multiple choice",
  picture_select: "Pick the picture",
  match_pair: "Match the pairs",
  drag_answer: "Drag into the sentence",
};

export interface QuizQuestionEditorProps {
  initial: QuestionDraft;
  isBusy: boolean;
  error?: string;
  onSubmit: (payload: {
    format: QuizQuestionType;
    definition: unknown;
  }) => void;
  onCancel: () => void;
}

export function QuizQuestionEditor({
  initial,
  isBusy,
  error,
  onSubmit,
  onCancel,
}: QuizQuestionEditorProps) {
  const [draft, setDraft] = useState<QuestionDraft>(initial);
  const [previewLocale, setPreviewLocale] = useState<Locale>("en");

  const definition = useMemo(() => compileQuestion(draft), [draft]);
  // Member schema, not the union: a failed union is one root-level issue, leaving messages nowhere to land.
  const parsed = useMemo(
    () => QUIZ_QUESTION_SCHEMAS[draft.format].safeParse(definition),
    [definition, draft.format],
  );
  const issues = useMemo(
    () =>
      parsed.success
        ? toIssueMap([])
        : toIssueMap(parsed.error.issues, knownQuestionPaths(draft)),
    [parsed, draft],
  );

  function update(change: Partial<QuestionDraft>) {
    setDraft((current) => ({ ...current, ...change }));
  }

  /** Switching format keeps typed content; options are re-blanked only when the new format's bounds cannot hold them. */
  function changeFormat(format: QuizQuestionType) {
    setDraft((current) => {
      const fits =
        current.options.length >= MINIMUM_OPTIONS[format] &&
        current.options.length <= MAXIMUM_OPTIONS[format];
      return {
        ...current,
        format,
        options: fits ? current.options : emptyQuestionDraft(format).options,
      };
    });
  }

  const isMatchPair = draft.format === "match_pair";

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <form
        className="flex min-w-0 flex-1 flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!parsed.success) return;
          onSubmit({ format: draft.format, definition: parsed.data });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="question-format">Format</Label>
            <SelectMenu
              value={draft.format}
              disabled={isBusy}
              onValueChange={(value) =>
                changeFormat(
                  optionValue(QUIZ_QUESTION_TYPES, value, draft.format),
                )
              }
            >
              <SelectMenuTrigger id="question-format" size="sm" />
              <SelectMenuContent>
                {QUIZ_QUESTION_TYPES.map((format) => (
                  <SelectMenuItem key={format} value={format}>
                    {FORMAT_LABELS[format]}
                  </SelectMenuItem>
                ))}
              </SelectMenuContent>
            </SelectMenu>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="question-difficulty">Difficulty</Label>
            <SelectMenu
              value={draft.difficulty ?? DEFAULT_QUIZ_DIFFICULTY}
              disabled={isBusy}
              onValueChange={(value) =>
                update({
                  difficulty: optionValue(
                    QUIZ_DIFFICULTIES,
                    value,
                    DEFAULT_QUIZ_DIFFICULTY,
                  ),
                })
              }
            >
              <SelectMenuTrigger id="question-difficulty" size="sm" />
              <SelectMenuContent>
                {QUIZ_DIFFICULTIES.map((difficulty) => (
                  <SelectMenuItem key={difficulty} value={difficulty}>
                    {DIFFICULTY_LABELS[difficulty]}
                  </SelectMenuItem>
                ))}
              </SelectMenuContent>
            </SelectMenu>
          </div>
        </div>

        <FormSection title="Question" error={issues.at(["prompt"])}>
          <LocalePair>
            {LOCALES.map((locale) => (
              <Field
                key={locale}
                id={`prompt-${locale}`}
                isMultiline
                label={`Prompt (${LOCALE_LABELS[locale]})`}
                value={draft.prompt[locale]}
                error={issues.at(["prompt", locale])}
                isDisabled={isBusy}
                onChange={(value) =>
                  update({ prompt: { ...draft.prompt, [locale]: value } })
                }
              />
            ))}
          </LocalePair>
        </FormSection>

        {draft.format === "drag_answer" ? (
          <FormSection
            title="Sentence"
            hint="Put {blank} where the answer goes, exactly once in each language."
            error={issues.at(["sentence"])}
          >
            <LocalePair>
              {LOCALES.map((locale) => (
                <Field
                  key={locale}
                  id={`sentence-${locale}`}
                  isMultiline
                  label={`Sentence (${LOCALE_LABELS[locale]})`}
                  value={draft.sentence[locale]}
                  error={issues.at(["sentence", locale])}
                  isDisabled={isBusy}
                  onChange={(value) =>
                    update({ sentence: { ...draft.sentence, [locale]: value } })
                  }
                />
              ))}
            </LocalePair>
          </FormSection>
        ) : null}

        {isMatchPair ? (
          <>
            <OptionList
              field="leftColumn"
              title="Left column"
              options={draft.leftColumn}
              format={draft.format}
              issues={issues}
              isBusy={isBusy}
              onChange={(leftColumn) => update({ leftColumn })}
              onRemove={(removed) =>
                update({
                  leftColumn: draft.leftColumn.filter(
                    (option) => option !== removed,
                  ),
                  pairing: withPair(draft.pairing, removed.id, ""),
                })
              }
            />
            <OptionList
              field="rightColumn"
              title="Right column"
              options={draft.rightColumn}
              format={draft.format}
              issues={issues}
              isBusy={isBusy}
              idOffset={draft.leftColumn.length}
              onChange={(rightColumn) => update({ rightColumn })}
              onRemove={(removed) =>
                update({
                  rightColumn: draft.rightColumn.filter(
                    (option) => option !== removed,
                  ),
                  pairing: Object.fromEntries(
                    Object.entries(draft.pairing).filter(
                      ([, rightId]) => rightId !== removed.id,
                    ),
                  ),
                })
              }
            />
            <FormSection
              title="Correct pairs"
              hint="Every item on the left needs a match, or the question cannot be finished."
            >
              <LocalePair>
                {draft.leftColumn.map((option) => (
                  <div key={option.id} className="flex flex-col gap-1.5">
                    <Label htmlFor={`pair-${option.id}`}>
                      {option.text.en || option.id} matches
                    </Label>
                    <SelectMenu
                      value={draft.pairing[option.id] ?? ""}
                      disabled={isBusy}
                      onValueChange={(value) =>
                        update({
                          pairing: withPair(draft.pairing, option.id, value),
                        })
                      }
                    >
                      <SelectMenuTrigger
                        id={`pair-${option.id}`}
                        size="sm"
                        placeholder="Choose…"
                      />
                      <SelectMenuContent>
                        {draft.rightColumn.map((right) => (
                          <SelectMenuItem key={right.id} value={right.id}>
                            {right.text.en || right.id}
                          </SelectMenuItem>
                        ))}
                      </SelectMenuContent>
                    </SelectMenu>
                  </div>
                ))}
              </LocalePair>
            </FormSection>
          </>
        ) : (
          <OptionList
            field="options"
            title="Answers"
            hint="Mark the one that is right."
            options={draft.options}
            format={draft.format}
            issues={issues}
            isBusy={isBusy}
            onChange={(options) => update({ options })}
            onRemove={(removed) =>
              update({
                options: draft.options.filter((option) => option !== removed),
                correctOptionId:
                  draft.correctOptionId === removed.id
                    ? ""
                    : draft.correctOptionId,
              })
            }
            correct={{
              id: draft.correctOptionId,
              error: issues.at(["correctOptionId"]),
              onChange: (correctOptionId) => update({ correctOptionId }),
            }}
          />
        )}

        <FormSection
          title="Hints (optional)"
          hint="Shown one at a time, only after a wrong answer. Say what to look at, never the answer."
          error={issues.at(["hints"])}
        >
          {draft.hints.map((hint, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pair of slots, never reordered.
              key={index}
              className="flex flex-col gap-1.5"
            >
              <LocalePair>
                {LOCALES.map((locale) => (
                  <Field
                    key={locale}
                    id={`hint-${index}-${locale}`}
                    isMultiline
                    label={`Hint ${index + 1} (${LOCALE_LABELS[locale]})`}
                    value={hint[locale]}
                    error={issues.at(["hints", index, locale])}
                    isDisabled={isBusy}
                    onChange={(value) =>
                      update({
                        hints: draft.hints.map((one, position) =>
                          position === index
                            ? { ...one, [locale]: value }
                            : one,
                        ),
                      })
                    }
                  />
                ))}
              </LocalePair>
              {issues.at(["hints", index]) ? (
                <p role="alert" className="text-destructive text-xs">
                  {issues.at(["hints", index])}
                </p>
              ) : null}
            </div>
          ))}
        </FormSection>

        <FormDisclosure
          title="Narration (optional for Class 3–5)"
          isInitiallyOpen={LOCALES.some(
            (locale) => initial.promptAudio[locale] !== "",
          )}
          hasError={issues.under(["promptAudio"]) !== undefined}
        >
          <p className="text-muted-foreground text-xs">
            Both languages or neither. Class 1–2 questions should have it;
            without it the question shows no speaker.
          </p>
          <LocalePair>
            {LOCALES.map((locale) => (
              <MediaPicker
                key={locale}
                id={`prompt-audio-${locale}`}
                label={`Prompt audio (${LOCALE_LABELS[locale]})`}
                kind="audio"
                language={locale}
                value={draft.promptAudio[locale]}
                isDisabled={isBusy}
                onChange={(asset) =>
                  update({
                    promptAudio: {
                      ...draft.promptAudio,
                      [locale]: asset?.url ?? "",
                    },
                  })
                }
              />
            ))}
          </LocalePair>
          {issues.under(["promptAudio"]) ? (
            <p role="alert" className="text-destructive text-xs">
              {issues.under(["promptAudio"])}
            </p>
          ) : null}
        </FormDisclosure>

        {issues.unplaced.length > 0 ? (
          <div
            role="alert"
            className="flex flex-col gap-1 rounded-(--radius) border border-destructive bg-destructive/10 px-3 py-2 text-destructive text-xs"
          >
            {issues.unplaced.map((message) => (
              <span key={message}>{message}</span>
            ))}
          </div>
        ) : null}

        <FormFooter
          error={error}
          note={
            parsed.success
              ? undefined
              : "Save is disabled until the question is valid."
          }
        >
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={!parsed.success} isLoading={isBusy}>
            Save question
          </Button>
        </FormFooter>
      </form>

      <aside className="flex w-full shrink-0 flex-col gap-2 lg:sticky lg:top-0 lg:w-[30rem] lg:self-start">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-foreground text-sm">Preview</h3>
          <div className="flex gap-1.5">
            {LOCALES.map((locale) => (
              <AdminFilterChip
                key={locale}
                isSelected={previewLocale === locale}
                onClick={() => setPreviewLocale(locale)}
              >
                {LOCALE_LABELS[locale]}
              </AdminFilterChip>
            ))}
          </div>
        </div>

        {/* Kid theme so the preview wears the palette a child sees. */}
        <ThemeScope
          theme="kid"
          className="flex min-h-[420px] flex-col overflow-hidden rounded-(--radius) border border-border bg-background p-4"
        >
          {parsed.success ? (
            <QuizEngine
              // Keyed on the payload so a format or locale change remounts the engine.
              key={`${JSON.stringify(parsed.data)}-${previewLocale}`}
              quizId="preview"
              questions={[{ id: "preview", definition: parsed.data }]}
              locale={previewLocale}
              onFinish={() => {
                // A preview records nothing; `QuizStep` submits in a real lesson.
              }}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              The preview appears once the question is valid.
            </p>
          )}
        </ThemeScope>
      </aside>
    </div>
  );
}

function withPair(
  pairing: Record<string, string>,
  leftId: string,
  rightId: string,
): Record<string, string> {
  const next = { ...pairing };
  if (rightId === "") delete next[leftId];
  else next[leftId] = rightId;
  return next;
}

function Field({
  id,
  label,
  value,
  error,
  isDisabled,
  isMultiline = false,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  isDisabled?: boolean;
  /** For text long enough to be cut off in a single line. */
  isMultiline?: boolean;
  onChange: (value: string) => void;
}) {
  const control = {
    id,
    size: "sm" as const,
    value,
    disabled: isDisabled,
    "aria-invalid": error !== undefined,
  };
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {isMultiline ? (
        <Textarea
          {...control}
          rows={2}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          {...control}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {error ? (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface OptionListProps {
  field: "options" | "leftColumn" | "rightColumn";
  title: string;
  hint?: string;
  options: OptionDraft[];
  format: QuizQuestionType;
  issues: IssueMap;
  isBusy: boolean;
  /** Where this column's option numbering starts. See `nextOption`. */
  idOffset?: number;
  onChange: (options: OptionDraft[]) => void;
  /** Apart from `onChange`: whatever pointed at the option has to be cleared with it. */
  onRemove: (option: OptionDraft) => void;
  /** Absent for a match-the-pairs column, which has no single right answer. */
  correct?: {
    id: string;
    error?: string;
    onChange: (optionId: string) => void;
  };
}

function OptionList({
  field,
  title,
  hint,
  options,
  format,
  issues,
  isBusy,
  idOffset = 0,
  onChange,
  onRemove,
  correct,
}: OptionListProps) {
  const noun = correct === undefined ? "Item" : "Answer";

  function replace(index: number, change: Partial<OptionDraft>) {
    onChange(
      options.map((option, position) =>
        position === index ? { ...option, ...change } : option,
      ),
    );
  }

  return (
    <FormSection
      title={title}
      hint={hint}
      error={correct?.error ?? issues.at([field])}
    >
      {options.map((option, index) => {
        const prefix = `${field}-${index}`;
        const at = [field, index];
        const name = `${noun} ${index + 1}`;
        const isCorrect = correct !== undefined && correct.id === option.id;
        // What no field below shows itself; the form has no input for an option's stored audio.
        const optionError =
          issues.at(at) ??
          issues.at([...at, "text"]) ??
          issues.at([...at, "image"]) ??
          issues.at([...at, "image", "alt"]) ??
          issues.under([...at, "audio"]);

        const picture = (
          <>
            <MediaPicker
              id={`${prefix}-image`}
              label={
                format === "picture_select" ? "Picture (required)" : "Picture"
              }
              kind="image"
              value={option.imageUrl}
              isDisabled={isBusy}
              error={issues.under([...at, "image", "url"])}
              onChange={(asset) =>
                replace(index, { imageUrl: asset?.url ?? "" })
              }
            />
            {/* Only once there is a picture; optional in the schema but never dropped on edit. */}
            {option.imageUrl !== "" ? (
              <LocalePair>
                {LOCALES.map((locale) => (
                  <Field
                    key={locale}
                    id={`${prefix}-alt-${locale}`}
                    label={`Picture description (${LOCALE_LABELS[locale]})`}
                    value={option.imageAlt[locale]}
                    error={issues.at([...at, "image", "alt", locale])}
                    isDisabled={isBusy}
                    onChange={(value) =>
                      replace(index, {
                        imageAlt: { ...option.imageAlt, [locale]: value },
                      })
                    }
                  />
                ))}
              </LocalePair>
            ) : null}
          </>
        );

        return (
          <div
            // Not the id: the author edits that, and a changing key would remount the field mid-typing.
            // biome-ignore lint/suspicious/noArrayIndexKey: every input is controlled, so a removal loses nothing.
            key={index}
            className={cn(
              "flex flex-col gap-3 rounded-(--radius) border bg-muted/40 p-3",
              isCorrect ? "border-success" : "border-transparent",
            )}
          >
            <div className="flex min-h-11 items-center gap-4">
              <p
                id={`${prefix}-name`}
                className="font-semibold text-foreground text-sm"
              >
                {name}
              </p>
              {correct ? (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-foreground text-sm">
                  <input
                    type="radio"
                    name="correct-option"
                    className="focus-ring size-4 accent-success"
                    checked={isCorrect}
                    disabled={isBusy}
                    aria-labelledby={`${prefix}-correct ${prefix}-name`}
                    onChange={() => correct.onChange(option.id)}
                  />
                  <span id={`${prefix}-correct`}>Correct answer</span>
                </label>
              ) : null}
              <ConfirmButton
                size="sm"
                variant="ghost"
                className="ml-auto"
                disabled={isBusy || options.length <= MINIMUM_OPTIONS[format]}
                aria-label={`Remove ${noun.toLowerCase()} ${index + 1} from ${title.toLowerCase()}`}
                title={`Remove ${name.toLowerCase()} from ${title.toLowerCase()}?`}
                description={`${
                  isCorrect
                    ? "This is the correct answer, so you will have to mark another one. "
                    : ""
                }Its text, picture and audio are cleared from this form, and gone for good once you save the question.`}
                confirmLabel={`Remove ${noun.toLowerCase()}`}
                onConfirm={() => onRemove(option)}
              >
                <Trash2 aria-hidden="true" />
              </ConfirmButton>
            </div>

            <LocalePair>
              {LOCALES.map((locale) => (
                <Field
                  key={locale}
                  id={`${prefix}-text-${locale}`}
                  label={`Text (${LOCALE_LABELS[locale]})`}
                  value={option.text[locale]}
                  error={issues.at([...at, "text", locale])}
                  isDisabled={isBusy}
                  onChange={(value) =>
                    replace(index, {
                      text: { ...option.text, [locale]: value },
                    })
                  }
                />
              ))}
            </LocalePair>
            {optionError ? (
              <p role="alert" className="text-destructive text-xs">
                {optionError}
              </p>
            ) : null}

            {format === "picture_select" ? picture : null}
            <FormDisclosure
              title={
                format === "picture_select" ? "Option id" : "Picture and id"
              }
              isInitiallyOpen={
                format !== "picture_select" && option.imageUrl !== ""
              }
              hasError={
                issues.at([...at, "id"]) !== undefined ||
                (format !== "picture_select" &&
                  issues.under([...at, "image"]) !== undefined)
              }
            >
              {format === "picture_select" ? null : picture}
              <Field
                id={`${prefix}-id`}
                label="Option id"
                value={option.id}
                error={issues.at([...at, "id"])}
                isDisabled={isBusy}
                onChange={(value) => replace(index, { id: value })}
              />
            </FormDisclosure>
          </div>
        );
      })}

      <Button
        type="button"
        size="sm"
        variant="outline"
        className="self-start"
        disabled={isBusy || options.length >= MAXIMUM_OPTIONS[format]}
        onClick={() => onChange([...options, nextOption(options, idOffset)])}
      >
        Add {noun.toLowerCase()}
      </Button>
    </FormSection>
  );
}
