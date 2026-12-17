"use client";

import type {
  AdminLesson,
  AdminWorld,
  GradeLevelValue,
  Locale,
} from "@kidlearn/types";
import { LOCALES } from "@kidlearn/types";
import {
  Button,
  DialogFooter,
  Input,
  Label,
  SelectMenu,
  SelectMenuContent,
  SelectMenuItem,
  SelectMenuTrigger,
  Textarea,
} from "@kidlearn/ui";
import { type FormEvent, useMemo, useState } from "react";
import type { ContentDraft } from "@/features/admin/api/content-api";
import { ExplainerEditor } from "@/features/admin/editors/ExplainerEditor";
import {
  type CardDraft,
  draftFromExplainer,
  parseExplainerDraft,
} from "@/features/admin/editors/explainer-draft";
import { LOCALE_LABELS } from "@/features/admin/ui/admin-labels";
import { GradeLevelPicker } from "./GradeLevelPicker";
import { LocaleTabs } from "./LocaleTabs";

type LocaleFields = {
  title: string;
  introScript: string;
};

const EMPTY_LOCALE: LocaleFields = {
  title: "",
  introScript: "",
};

const REQUIRED_LOCALE_FIELDS = [
  { key: "title", label: "title" },
  { key: "introScript", label: "intro script" },
] as const satisfies ReadonlyArray<{ key: keyof LocaleFields; label: string }>;

export interface LessonFormProps {
  existing?: AdminLesson;
  topicId?: string;
  worlds: AdminWorld[];
  isBusy: boolean;
  error?: string;
  onSubmit: (draft: ContentDraft) => void;
  onCancel: () => void;
}

export function LessonForm({
  existing,
  topicId,
  worlds,
  isBusy,
  error,
  onSubmit,
  onCancel,
}: LessonFormProps) {
  const isEditing = existing !== undefined;

  const [slug, setSlug] = useState(existing?.slug ?? "");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [worldId, setWorldId] = useState(
    existing?.worldId ?? worlds[0]?.id ?? "",
  );
  const [gradeLevels, setGradeLevels] = useState<GradeLevelValue[]>(
    existing?.gradeLevels ?? [],
  );
  const [concepts, setConcepts] = useState(
    (existing?.conceptsIntroduced ?? []).join(", "),
  );
  const [activityId, setActivityId] = useState(existing?.activityId ?? "");
  const [quizId, setQuizId] = useState(existing?.quizId ?? "");
  const [locales, setLocales] = useState<Record<Locale, LocaleFields>>({
    en: toLocaleFields(existing, "en"),
    bn: toLocaleFields(existing, "bn"),
  });
  const [activeLocale, setActiveLocale] = useState<Locale>("en");
  const [fieldError, setFieldError] = useState<string>();
  const [cards, setCards] = useState<CardDraft[]>(() =>
    draftFromExplainer(existing?.explainer),
  );
  const parsedExplainer = useMemo(() => parseExplainerDraft(cards), [cards]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const gap = findMissingLocaleField(locales);
    if (gap !== undefined) {
      setActiveLocale(gap.locale);
      setFieldError(
        `Add the ${LOCALE_LABELS[gap.locale]} ${gap.label} before saving.`,
      );
      return;
    }

    if (parsedExplainer.explainer === undefined) {
      setFieldError("Fix the explainer cards before saving.");
      return;
    }

    setFieldError(undefined);

    const draft: ContentDraft = {
      title,
      worldId,
      gradeLevels,
      // Trimmed and emptied so a trailing comma doesn't become a token no weekly report matches.
      conceptsIntroduced: concepts
        .split(",")
        .map((one) => one.trim())
        .filter(Boolean),
      // `null` clears the link on the server; `""` would be an invalid uuid.
      activityId: activityId.trim() === "" ? null : activityId.trim(),
      quizId: quizId.trim() === "" ? null : quizId.trim(),
      explainer: parsedExplainer.explainer,
      translations: {
        en: toPayload(locales.en),
        bn: toPayload(locales.bn),
      },
      ...(isEditing ? {} : { slug, topicId }),
    };

    onSubmit(draft);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lesson-slug">Slug</Label>
          <Input
            size="sm"
            id="lesson-slug"
            value={slug}
            required={!isEditing}
            disabled={isEditing || isBusy}
            placeholder="letter-a"
            onChange={(event) => setSlug(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lesson-title">Internal title</Label>
          <Input
            size="sm"
            id="lesson-title"
            value={title}
            required
            disabled={isBusy}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="lesson-world">World</Label>
        <SelectMenu
          value={worldId}
          required
          disabled={isBusy || worlds.length === 0}
          onValueChange={setWorldId}
        >
          <SelectMenuTrigger
            id="lesson-world"
            size="sm"
            placeholder="No worlds yet"
            aria-describedby="lesson-world-hint"
          />
          <SelectMenuContent>
            {worlds.map((world) => (
              <SelectMenuItem key={world.id} value={world.id}>
                {world.name}
              </SelectMenuItem>
            ))}
          </SelectMenuContent>
        </SelectMenu>
        <p id="lesson-world-hint" className="text-muted-foreground text-xs">
          A lesson in an unpublished world stays invisible to children even once
          published — the world carries its own status.
        </p>
      </div>

      <GradeLevelPicker
        value={gradeLevels}
        onChange={setGradeLevels}
        isBusy={isBusy}
      />

      <LocaleTabs
        active={activeLocale}
        onActiveChange={setActiveLocale}
        render={(locale) => (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`lesson-title-${locale}`}>
                Title a child sees ({LOCALE_LABELS[locale]})
              </Label>
              <Input
                size="sm"
                id={`lesson-title-${locale}`}
                value={locales[locale].title}
                disabled={isBusy}
                aria-invalid={
                  fieldError !== undefined &&
                  locales[locale].title.trim() === ""
                }
                onChange={(event) =>
                  setLocales(setField(locale, "title", event.target.value))
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`lesson-script-${locale}`}>
                Intro script ({LOCALE_LABELS[locale]})
              </Label>
              <Textarea
                size="sm"
                id={`lesson-script-${locale}`}
                value={locales[locale].introScript}
                rows={3}
                disabled={isBusy}
                aria-describedby={`lesson-script-hint-${locale}`}
                aria-invalid={
                  fieldError !== undefined &&
                  locales[locale].introScript.trim() === ""
                }
                onChange={(event) =>
                  setLocales(
                    setField(locale, "introScript", event.target.value),
                  )
                }
              />
              <p
                id={`lesson-script-hint-${locale}`}
                className="text-muted-foreground text-xs"
              >
                What the mascot says before the explainer cards.
              </p>
            </div>
          </div>
        )}
      />

      <fieldset className="flex flex-col gap-3">
        <legend className="font-semibold text-foreground text-sm">
          Explainer cards
        </legend>
        <ExplainerEditor
          cards={cards}
          parsed={parsedExplainer}
          isBusy={isBusy}
          onChange={setCards}
        />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lesson-activity">Activity id</Label>
          <Input
            size="sm"
            id="lesson-activity"
            value={activityId}
            disabled={isBusy}
            placeholder="Optional"
            onChange={(event) => setActivityId(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lesson-quiz">Quiz id</Label>
          <Input
            size="sm"
            id="lesson-quiz"
            value={quizId}
            disabled={isBusy}
            placeholder="Optional"
            onChange={(event) => setQuizId(event.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="lesson-concepts">Concepts introduced</Label>
        <Input
          size="sm"
          id="lesson-concepts"
          value={concepts}
          disabled={isBusy}
          placeholder="letter:A, word:apple, number:7"
          aria-describedby="lesson-concepts-hint"
          onChange={(event) => setConcepts(event.target.value)}
        />
        <p id="lesson-concepts-hint" className="text-muted-foreground text-xs">
          Comma separated, each prefixed <code>letter:</code>,{" "}
          <code>word:</code> or <code>number:</code>. These are what a weekly
          report counts as new this week.
        </p>
      </div>

      {(fieldError ?? error) ? (
        <p role="alert" className="text-destructive text-sm">
          {fieldError ?? error}
        </p>
      ) : null}

      <DialogFooter className="border-border border-t pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={gradeLevels.length === 0 || worldId === ""}
          isLoading={isBusy}
        >
          {isEditing ? "Save" : "Create draft"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function findMissingLocaleField(
  locales: Record<Locale, LocaleFields>,
): { locale: Locale; label: string } | undefined {
  for (const locale of LOCALES) {
    for (const field of REQUIRED_LOCALE_FIELDS) {
      if (locales[locale][field.key].trim() === "") {
        return { locale, label: field.label };
      }
    }
  }
  return undefined;
}

function toLocaleFields(
  lesson: AdminLesson | undefined,
  locale: Locale,
): LocaleFields {
  const translation = lesson?.translations[locale];
  if (!translation) return EMPTY_LOCALE;
  return {
    title: translation.title,
    introScript: translation.introScript,
  };
}

function toPayload(fields: LocaleFields) {
  return {
    title: fields.title,
    introScript: fields.introScript,
  };
}

function setField(locale: Locale, field: keyof LocaleFields, value: string) {
  return (current: Record<Locale, LocaleFields>) => ({
    ...current,
    [locale]: { ...current[locale], [field]: value },
  });
}
