"use client";

import type { AdminStory, Locale } from "@kidlearn/types";
import { LOCALES, STORY_PAGE_BOUNDS } from "@kidlearn/types";
import { Button, Input, Label, Textarea } from "@kidlearn/ui";
import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { GradeLevelPicker } from "@/app/(admin)/admin/curriculum/_components/GradeLevelPicker";
import type { ContentDraft } from "@/features/admin/api/content-api";
import { MediaPicker } from "@/features/admin/media/MediaPicker";
import { LOCALE_LABELS } from "@/features/admin/ui/admin-labels";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { FormFooter } from "@/features/admin/ui/FormFooter";
import { FormSection, LocalePair } from "@/features/admin/ui/FormSection";
import { StoryQuestionDialog, StoryQuizFields } from "./StoryQuizFields";
import {
  draftFrom,
  emptyPage,
  type LocalizedDraft,
  movePage,
  type PageDraft,
  type StoryDraft,
  slugFrom,
  storyBody,
  withQuestion,
} from "./story-draft";

export interface StoryFormProps {
  existing?: AdminStory;
  isBusy: boolean;
  error?: string;
  onSubmit: (body: ContentDraft) => void;
  onCancel: () => void;
}

export function StoryForm({
  existing,
  isBusy,
  error,
  onSubmit,
  onCancel,
}: StoryFormProps) {
  const [draft, setDraft] = useState(() => draftFrom(existing));
  const [isSlugTyped, setIsSlugTyped] = useState(false);

  const isEditing = existing !== undefined;
  const slug = isEditing || isSlugTyped ? draft.slug : slugFrom(draft.title.en);
  const { pages, quiz } = draft;
  /** The question on screen in its own dialog; `key` is absent for a new one. */
  const [openQuestion, setOpenQuestion] = useState<{ key?: string }>();

  const update = (change: Partial<StoryDraft>) =>
    setDraft((current) => ({ ...current, ...change }));

  // From the current draft, not the rendered one: two uploads may finish between renders.
  const updatePage = (key: string, change: Partial<PageDraft>) =>
    setDraft((current) => ({
      ...current,
      pages: current.pages.map((one) =>
        one.key === key ? { ...one, ...change } : one,
      ),
    }));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit({ ...storyBody(draft), ...(isEditing ? {} : { slug }) });
  }

  return (
    <>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        <FormSection title="About the story">
          <LocalizedFields
            id="story-title"
            label="Title"
            maxLength={200}
            value={draft.title}
            isDisabled={isBusy}
            onChange={(title) => update({ title })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="story-theme">Theme</Label>
              <Input
                size="sm"
                id="story-theme"
                value={draft.theme}
                required
                maxLength={200}
                disabled={isBusy}
                placeholder="Kindness"
                onChange={(event) => update({ theme: event.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="story-slug">Slug</Label>
              <Input
                size="sm"
                id="story-slug"
                value={slug}
                required
                maxLength={64}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Lowercase letters and numbers, separated by hyphens"
                disabled={isEditing || isBusy}
                aria-describedby="story-slug-hint"
                onChange={(event) => {
                  setIsSlugTyped(true);
                  update({ slug: event.target.value });
                }}
              />
              <p id="story-slug-hint" className="text-muted-foreground text-xs">
                {isEditing
                  ? "Fixed once created. A story file is matched by it."
                  : "Made from the English title. Lowercase words separated by hyphens."}
              </p>
            </div>
          </div>
          <LocalizedFields
            id="story-moral"
            label="Moral"
            maxLength={500}
            rows={2}
            value={draft.moral}
            isDisabled={isBusy}
            onChange={(moral) => update({ moral })}
          />
          <GradeLevelPicker
            value={draft.gradeLevels}
            isBusy={isBusy}
            onChange={(gradeLevels) => update({ gradeLevels })}
          />
          <MediaPicker
            id="story-cover"
            label="Cover picture"
            kind="image"
            value={draft.coverUrl}
            isDisabled={isBusy}
            onChange={(asset) =>
              update({
                coverAssetId: asset?.id ?? null,
                coverUrl: asset?.url ?? "",
              })
            }
          />
        </FormSection>

        {pages.map((page, index) => (
          <PageFields
            key={page.key}
            page={page}
            number={index + 1}
            count={pages.length}
            isBusy={isBusy}
            onChange={(change) => updatePage(page.key, change)}
            onMove={(offset) =>
              update({ pages: movePage(pages, index, offset) })
            }
            onRemove={() =>
              update({ pages: pages.filter((one) => one.key !== page.key) })
            }
          />
        ))}

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-start"
          disabled={isBusy || pages.length >= STORY_PAGE_BOUNDS.max}
          onClick={() => update({ pages: [...pages, emptyPage()] })}
        >
          <Plus aria-hidden="true" className="size-4!" />
          Add page
        </Button>

        <StoryQuizFields
          questions={quiz}
          isBusy={isBusy}
          onEdit={(key) => setOpenQuestion({ key })}
          onRemove={(key) =>
            update({ quiz: quiz.filter((one) => one.key !== key) })
          }
        />

        <FormFooter error={error} note={pageCountNote(pages.length)}>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isBusy}
            disabled={draft.gradeLevels.length === 0}
          >
            {isEditing ? "Save" : "Create draft"}
          </Button>
        </FormFooter>
      </form>
      {openQuestion === undefined ? null : (
        <StoryQuestionDialog
          definition={
            quiz.find((one) => one.key === openQuestion.key)?.definition
          }
          onClose={() => setOpenQuestion(undefined)}
          onSave={(definition) => {
            update({ quiz: withQuestion(quiz, openQuestion.key, definition) });
            setOpenQuestion(undefined);
          }}
        />
      )}
    </>
  );
}

function pageCountNote(count: number): string {
  const { min, max } = STORY_PAGE_BOUNDS;
  const pages = `${count} ${count === 1 ? "page" : "pages"}`;
  return count < min
    ? `${pages}. You can save now, but publishing needs ${min} to ${max}.`
    : `${pages} of ${max} at most.`;
}

function PageFields({
  page,
  number,
  count,
  isBusy,
  onChange,
  onMove,
  onRemove,
}: {
  page: PageDraft;
  number: number;
  count: number;
  isBusy: boolean;
  onChange: (change: Partial<PageDraft>) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <FormSection
      title={`Page ${number}`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isBusy || number === 1}
            aria-label={`Move page ${number} up`}
            onClick={() => onMove(-1)}
          >
            Move up
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isBusy || number === count}
            aria-label={`Move page ${number} down`}
            onClick={() => onMove(1)}
          >
            Move down
          </Button>
          <ConfirmButton
            size="sm"
            variant="ghost"
            disabled={isBusy || count === 1}
            aria-label={`Remove page ${number}`}
            title={`Remove page ${number}?`}
            description="Its text in both languages, its picture and any narration are cleared from this form, and gone for good once you save the story."
            confirmLabel="Remove page"
            onConfirm={onRemove}
          >
            Remove
          </ConfirmButton>
        </div>
      }
    >
      <LocalizedFields
        id={`story-page-${page.key}`}
        label="Text"
        maxLength={1000}
        rows={3}
        value={page.text}
        isDisabled={isBusy}
        onChange={(text) => onChange({ text })}
      />
      <MediaPicker
        id={`story-page-${page.key}-picture`}
        label="Picture"
        kind="image"
        value={page.illustrationUrl}
        isDisabled={isBusy}
        onChange={(asset) =>
          onChange({
            illustrationAssetId: asset?.id ?? null,
            illustrationUrl: asset?.url ?? "",
          })
        }
      />
    </FormSection>
  );
}

/** One text in both languages. `rows` makes it a text area. */
function LocalizedFields({
  id,
  label,
  value,
  maxLength,
  rows,
  isDisabled,
  onChange,
}: {
  id: string;
  label: string;
  value: LocalizedDraft;
  maxLength: number;
  rows?: number;
  isDisabled: boolean;
  onChange: (value: LocalizedDraft) => void;
}) {
  const fieldProps = (locale: Locale) => ({
    id: `${id}-${locale}`,
    lang: locale,
    value: value[locale],
    required: true,
    maxLength,
    disabled: isDisabled,
  });
  return (
    <LocalePair>
      {LOCALES.map((locale) => (
        <div key={locale} className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor={`${id}-${locale}`}>
            {label} ({LOCALE_LABELS[locale]})
          </Label>
          {rows === undefined ? (
            <Input
              size="sm"
              {...fieldProps(locale)}
              onChange={(event) =>
                onChange({ ...value, [locale]: event.target.value })
              }
            />
          ) : (
            <Textarea
              size="sm"
              rows={rows}
              {...fieldProps(locale)}
              onChange={(event) =>
                onChange({ ...value, [locale]: event.target.value })
              }
            />
          )}
        </div>
      ))}
    </LocalePair>
  );
}
