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
  Input,
  Label,
  SelectMenu,
  SelectMenuContent,
  SelectMenuItem,
  SelectMenuTrigger,
  ThemeScope,
} from "@kidlearn/ui";
import { useMemo, useState } from "react";
import { AdminFilterChip } from "@/features/admin/ui/AdminFilterChip";
import {
  DIFFICULTY_LABELS,
  LOCALE_LABELS,
} from "@/features/admin/ui/admin-labels";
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
    <div className="flex flex-col gap-5 lg:flex-row">
      <form
        className="flex min-w-0 flex-1 flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!parsed.success) return;
          onSubmit({ format: draft.format, definition: parsed.data });
        }}
      >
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

        <Fieldset legend="Question prompt" error={issues.under(["prompt"])}>
          {LOCALES.map((locale) => (
            <Field
              key={locale}
              id={`prompt-${locale}`}
              label={`Prompt (${LOCALE_LABELS[locale]})`}
              value={draft.prompt[locale]}
              error={issues.at(["prompt", locale])}
              isDisabled={isBusy}
              onChange={(value) =>
                update({ prompt: { ...draft.prompt, [locale]: value } })
              }
            />
          ))}
        </Fieldset>

        <Fieldset
          legend="Narration (optional for Class 3–5)"
          hint="Both locales or neither. Class 1–2 questions should carry it; without it the question shows no speaker (FR-QUIZ-05)."
          error={issues.under(["promptAudio"])}
        >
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
        </Fieldset>

        {draft.format === "drag_answer" ? (
          <Fieldset
            legend="Sentence"
            hint="Put {blank} where the answer goes — exactly once, in each locale."
            error={issues.under(["sentence"])}
          >
            {LOCALES.map((locale) => (
              <Field
                key={locale}
                id={`sentence-${locale}`}
                label={`Sentence (${LOCALE_LABELS[locale]})`}
                value={draft.sentence[locale]}
                error={issues.at(["sentence", locale])}
                isDisabled={isBusy}
                onChange={(value) =>
                  update({ sentence: { ...draft.sentence, [locale]: value } })
                }
              />
            ))}
          </Fieldset>
        ) : null}

        {isMatchPair ? (
          <>
            <OptionList
              field="leftColumn"
              legend="Left column"
              options={draft.leftColumn}
              format={draft.format}
              issues={issues}
              isBusy={isBusy}
              onChange={(leftColumn) => update({ leftColumn })}
            />
            <OptionList
              field="rightColumn"
              legend="Right column"
              options={draft.rightColumn}
              format={draft.format}
              issues={issues}
              isBusy={isBusy}
              idOffset={draft.leftColumn.length}
              onChange={(rightColumn) => update({ rightColumn })}
            />
            <Fieldset
              legend="Correct pairs"
              hint="Every left option needs a match, or the question cannot be finished."
            >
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
            </Fieldset>
          </>
        ) : (
          <>
            <OptionList
              field="options"
              legend="Options"
              options={draft.options}
              format={draft.format}
              issues={issues}
              isBusy={isBusy}
              onChange={(options) => update({ options })}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="correct-option">Correct answer</Label>
              <SelectMenu
                value={draft.correctOptionId}
                disabled={isBusy}
                onValueChange={(value) => update({ correctOptionId: value })}
              >
                <SelectMenuTrigger
                  id="correct-option"
                  size="sm"
                  placeholder="Choose…"
                  aria-invalid={issues.at(["correctOptionId"]) !== undefined}
                />
                <SelectMenuContent>
                  {draft.options.map((option) => (
                    <SelectMenuItem key={option.id} value={option.id}>
                      {option.text.en || option.id}
                    </SelectMenuItem>
                  ))}
                </SelectMenuContent>
              </SelectMenu>
              {issues.at(["correctOptionId"]) ? (
                <p role="alert" className="text-destructive text-xs">
                  {issues.at(["correctOptionId"])}
                </p>
              ) : null}
            </div>
          </>
        )}

        <Fieldset
          legend="Hints (optional)"
          hint="Shown one at a time, only after a wrong answer. Say what to look at, never the answer."
          error={issues.at(["hints"])}
        >
          {draft.hints.map((hint, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pair of slots, never reordered.
              key={index}
              className="flex flex-col gap-3 rounded-(--radius) bg-muted/40 p-3"
            >
              {LOCALES.map((locale) => (
                <Field
                  key={locale}
                  id={`hint-${index}-${locale}`}
                  label={`Hint ${index + 1} (${LOCALE_LABELS[locale]})`}
                  value={hint[locale]}
                  error={issues.at(["hints", index, locale])}
                  isDisabled={isBusy}
                  onChange={(value) =>
                    update({
                      hints: draft.hints.map((one, position) =>
                        position === index ? { ...one, [locale]: value } : one,
                      ),
                    })
                  }
                />
              ))}
              {issues.at(["hints", index]) ? (
                <p role="alert" className="text-destructive text-xs">
                  {issues.at(["hints", index])}
                </p>
              ) : null}
            </div>
          ))}
        </Fieldset>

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

        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-border border-t pt-4">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={!parsed.success} isLoading={isBusy}>
            Save question
          </Button>
        </div>

        {!parsed.success ? (
          <p className="text-right text-muted-foreground text-xs">
            Save is disabled until the question is valid.
          </p>
        ) : null}
      </form>

      <aside className="flex w-full shrink-0 flex-col gap-2 lg:w-[380px]">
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
          className="min-h-[420px] overflow-hidden rounded-(--radius) border border-border bg-background"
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
            <p className="p-4 text-muted-foreground text-sm">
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

function Fieldset({
  legend,
  hint,
  error,
  children,
}: {
  legend: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-(--radius) border border-border p-3">
      <legend className="px-1 font-semibold text-foreground text-sm">
        {legend}
      </legend>
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
      {children}
      {error ? (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function Field({
  id,
  label,
  value,
  error,
  isDisabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  isDisabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        size="sm"
        value={value}
        disabled={isDisabled}
        aria-invalid={error !== undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function OptionList({
  field,
  legend,
  options,
  format,
  issues,
  isBusy,
  idOffset = 0,
  onChange,
}: {
  field: "options" | "leftColumn" | "rightColumn";
  legend: string;
  options: OptionDraft[];
  format: QuizQuestionType;
  issues: IssueMap;
  isBusy: boolean;
  /** Where this column's option numbering starts. See `nextOption`. */
  idOffset?: number;
  onChange: (options: OptionDraft[]) => void;
}) {
  function replace(index: number, change: Partial<OptionDraft>) {
    onChange(
      options.map((option, position) =>
        position === index ? { ...option, ...change } : option,
      ),
    );
  }

  return (
    <Fieldset legend={legend} error={issues.under([field])}>
      {options.map((option, index) => (
        <div
          key={option.id}
          className="flex flex-col gap-3 rounded-(--radius) bg-muted/40 p-3"
        >
          <Field
            id={`${field}-${index}-id`}
            label="Option id"
            value={option.id}
            error={issues.at([field, index, "id"])}
            isDisabled={isBusy}
            onChange={(value) => replace(index, { id: value })}
          />

          {LOCALES.map((locale) => (
            <Field
              key={locale}
              id={`${field}-${index}-text-${locale}`}
              label={`Label (${LOCALE_LABELS[locale]})`}
              value={option.text[locale]}
              error={issues.at([field, index, "text", locale])}
              isDisabled={isBusy}
              onChange={(value) =>
                replace(index, { text: { ...option.text, [locale]: value } })
              }
            />
          ))}

          <MediaPicker
            id={`${field}-${index}-image`}
            label={
              format === "picture_select" ? "Picture (required)" : "Picture"
            }
            kind="image"
            value={option.imageUrl}
            isDisabled={isBusy}
            error={issues.under([field, index, "image", "url"])}
            onChange={(asset) => replace(index, { imageUrl: asset?.url ?? "" })}
          />

          {/* Only once there is a picture; optional in the schema but never dropped on edit. */}
          {option.imageUrl !== ""
            ? LOCALES.map((locale) => (
                <Field
                  key={locale}
                  id={`${field}-${index}-alt-${locale}`}
                  label={`Picture description (${LOCALE_LABELS[locale]})`}
                  value={option.imageAlt[locale]}
                  error={issues.at([field, index, "image", "alt", locale])}
                  isDisabled={isBusy}
                  onChange={(value) =>
                    replace(index, {
                      imageAlt: { ...option.imageAlt, [locale]: value },
                    })
                  }
                />
              ))
            : null}
        </div>
      ))}

      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isBusy || options.length >= MAXIMUM_OPTIONS[format]}
          onClick={() => onChange([...options, nextOption(options, idOffset)])}
        >
          Add option
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={isBusy || options.length <= MINIMUM_OPTIONS[format]}
          onClick={() => onChange(options.slice(0, -1))}
        >
          Remove last
        </Button>
      </div>
    </Fieldset>
  );
}
