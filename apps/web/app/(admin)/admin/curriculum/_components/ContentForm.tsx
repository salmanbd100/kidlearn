"use client";

import type {
  AdminSubject,
  AdminTopic,
  GradeLevelValue,
  SubjectIcon as SubjectIconKey,
} from "@kidlearn/types";
import { GRADE_LEVELS, LOCALES, SUBJECT_ICONS } from "@kidlearn/types";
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
import { type FormEvent, useState } from "react";
import type { ContentDraft } from "@/features/admin/api/content-api";
import { MediaPicker } from "@/features/admin/media/MediaPicker";
import {
  GRADE_LABELS,
  LOCALE_LABELS,
  SUBJECT_ICON_LABELS,
} from "@/features/admin/ui/admin-labels";
import { FormFooter } from "@/features/admin/ui/FormFooter";
import { LocalePair } from "@/features/admin/ui/FormSection";
import { optionValue } from "@/features/admin/ui/select-option";
import { SubjectIcon } from "@/features/content/SubjectIcon";
import { SubjectArt } from "@/features/content/subject-art/SubjectArt";
import { subjectGradientStyle } from "@/features/content/subject-gradient";
import { GradeLevelPicker } from "./GradeLevelPicker";

export type NameOnlyResource = "subjects" | "topics";

type Existing = AdminSubject | AdminTopic;

export interface ContentFormProps {
  resource: NameOnlyResource;
  existing?: Existing;
  /** What a new row starts ticked with. */
  defaultGradeLevels?: GradeLevelValue[];
  subjectId?: string;
  /** The subjects on the page, so the form can say when a picture is already taken. */
  subjects?: AdminSubject[];
  isBusy: boolean;
  error?: string;
  onSubmit: (draft: ContentDraft) => void;
  onCancel: () => void;
}

interface SubjectLook {
  palette: Record<string, string>;
  icon: SubjectIconKey;
}

/** The one picture subjects may share: it has no drawings, so its cards never show another subject's. */
const UNDRAWN_ICON: SubjectIconKey = "book";

/** Content data, not theme tokens: what a new subject starts from until its author picks. */
const NEW_SUBJECT_LOOK: SubjectLook = {
  palette: { primary: "#00695C", secondary: "#80CBC4" },
  icon: UNDRAWN_ICON,
};

function initialLook(existing: Existing | undefined): SubjectLook {
  if (existing === undefined || !("palette" in existing)) {
    return NEW_SUBJECT_LOOK;
  }
  return {
    palette: { ...NEW_SUBJECT_LOOK.palette, ...existing.palette },
    icon: existing.icon,
  };
}

export function ContentForm({
  resource,
  existing,
  defaultGradeLevels = [],
  subjectId,
  subjects = [],
  isBusy,
  error,
  onSubmit,
  onCancel,
}: ContentFormProps) {
  const [slug, setSlug] = useState(existing?.slug ?? "");
  const [name, setName] = useState(existing?.name ?? "");
  const [translations, setTranslations] = useState({
    en: existing?.translations.en ?? "",
    bn: existing?.translations.bn ?? "",
  });
  const [gradeLevels, setGradeLevels] = useState<GradeLevelValue[]>(
    existing?.gradeLevels ?? defaultGradeLevels,
  );
  const [look, setLook] = useState(() => initialLook(existing));
  const [character, setCharacter] = useState(() =>
    existing !== undefined && "mascotAssetId" in existing
      ? { id: existing.mascotAssetId, url: existing.mascotImageUrl ?? "" }
      : { id: null, url: "" },
  );
  const [fieldError, setFieldError] = useState<string>();

  const isEditing = existing !== undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const missing = LOCALES.find(
      (locale) => translations[locale].trim() === "",
    );
    if (missing !== undefined) {
      setFieldError(
        `Add the ${LOCALE_LABELS[missing]} name a child sees before saving.`,
      );
      event.currentTarget
        .querySelector<HTMLElement>(`#content-name-${missing}`)
        ?.focus();
      return;
    }

    setFieldError(undefined);

    const draft: ContentDraft = {
      name,
      translations,
      ...(isEditing ? {} : { slug }),
      gradeLevels,
      ...(resource === "subjects"
        ? { ...look, mascotAssetId: character.id }
        : {}),
      ...(resource === "topics" && !isEditing ? { subjectId } : {}),
    };

    onSubmit(draft);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="content-slug">Slug</Label>
          <Input
            size="sm"
            id="content-slug"
            value={slug}
            disabled={isEditing || isBusy}
            required={!isEditing}
            placeholder="letters-and-sounds"
            aria-describedby="content-slug-hint"
            onChange={(event) => setSlug(event.target.value)}
          />
          <p id="content-slug-hint" className="text-muted-foreground text-xs">
            {isEditing
              ? "Fixed once created — it is part of the URL of anything published."
              : "Lowercase words separated by hyphens."}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="content-name">Internal name</Label>
          <Input
            size="sm"
            id="content-name"
            value={name}
            required
            disabled={isBusy}
            aria-describedby="content-name-hint"
            onChange={(event) => setName(event.target.value)}
          />
          <p id="content-name-hint" className="text-muted-foreground text-xs">
            What this list and the audit trail show. Children see the
            translations below.
          </p>
        </div>
      </div>

      <LocalePair>
        {LOCALES.map((locale) => (
          <div key={locale} className="flex flex-col gap-1.5">
            <Label htmlFor={`content-name-${locale}`}>
              Name a child sees ({LOCALE_LABELS[locale]})
            </Label>
            <Input
              size="sm"
              id={`content-name-${locale}`}
              value={translations[locale]}
              disabled={isBusy}
              aria-invalid={
                fieldError !== undefined && translations[locale].trim() === ""
              }
              onChange={(event) =>
                setTranslations((current) => ({
                  ...current,
                  [locale]: event.target.value,
                }))
              }
            />
          </div>
        ))}
      </LocalePair>

      <GradeLevelPicker
        value={gradeLevels}
        onChange={setGradeLevels}
        isBusy={isBusy}
      />

      {resource === "subjects" ? (
        <SubjectLookFields
          look={look}
          gradeLevels={gradeLevels}
          pictureOwner={subjects.find(
            (subject) =>
              subject.id !== existing?.id &&
              subject.icon === look.icon &&
              look.icon !== UNDRAWN_ICON,
          )}
          onChange={setLook}
          isBusy={isBusy}
        />
      ) : null}

      {resource === "subjects" ? (
        <MediaPicker
          id="content-character"
          label="Character in its lessons (optional)"
          kind="image"
          value={character.url}
          isDisabled={isBusy}
          onChange={(asset) =>
            setCharacter({ id: asset?.id ?? null, url: asset?.url ?? "" })
          }
        />
      ) : null}

      <FormFooter error={fieldError ?? error}>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={gradeLevels.length === 0}
          isLoading={isBusy}
        >
          {isEditing ? "Save" : "Create draft"}
        </Button>
      </FormFooter>
    </form>
  );
}

const COLOURS = [
  { key: "primary", label: "First colour" },
  { key: "secondary", label: "Second colour" },
] as const;

function SubjectLookFields({
  look,
  gradeLevels,
  pictureOwner,
  onChange,
  isBusy,
}: {
  look: SubjectLook;
  gradeLevels: GradeLevelValue[];
  pictureOwner: AdminSubject | undefined;
  onChange: (look: SubjectLook) => void;
  isBusy: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-end gap-4">
        {COLOURS.map(({ key, label }) => (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={`content-colour-${key}`}>{label}</Label>
            <Input
              size="sm"
              type="color"
              id={`content-colour-${key}`}
              value={look.palette[key]}
              disabled={isBusy}
              className="w-24 cursor-pointer p-1"
              onChange={(event) =>
                onChange({
                  ...look,
                  palette: { ...look.palette, [key]: event.target.value },
                })
              }
            />
          </div>
        ))}

        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <Label htmlFor="content-icon">Picture</Label>
          <SelectMenu
            value={look.icon}
            disabled={isBusy}
            onValueChange={(value) =>
              onChange({
                ...look,
                icon: optionValue(SUBJECT_ICONS, value, look.icon),
              })
            }
          >
            <SelectMenuTrigger
              id="content-icon"
              size="sm"
              aria-describedby={pictureOwner ? "content-icon-taken" : undefined}
            />
            <SelectMenuContent>
              {SUBJECT_ICONS.map((icon) => (
                <SelectMenuItem key={icon} value={icon}>
                  {SUBJECT_ICON_LABELS[icon]}
                </SelectMenuItem>
              ))}
            </SelectMenuContent>
          </SelectMenu>
        </div>

        <span
          aria-hidden="true"
          className="rounded-(--radius) border border-border p-2"
          style={subjectGradientStyle(look.palette)}
        >
          <SubjectIcon icon={look.icon} size="sm" />
        </span>
      </div>
      {pictureOwner ? (
        <p
          id="content-icon-taken"
          role="status"
          className="text-destructive text-xs"
        >
          {pictureOwner.name} already uses this picture, so children would see
          the same drawings on both cards. Choose{" "}
          {SUBJECT_ICON_LABELS[UNDRAWN_ICON]} until this subject has its own.
        </p>
      ) : null}
      <p className="text-muted-foreground text-xs">
        The tile shows the banner on the subject's own page.
      </p>

      <p className="mt-2 font-medium text-foreground text-sm">
        Cards on a child's home page
      </p>
      {gradeLevels.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          Choose a class to see its card.
        </p>
      ) : (
        <ThemeScope theme="kid">
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {GRADE_LEVELS.filter((grade) => gradeLevels.includes(grade)).map(
              (grade) => (
                <li
                  key={grade}
                  className="flex flex-col gap-1 text-center text-foreground text-xs"
                >
                  <SubjectArt
                    icon={look.icon}
                    iconSize="sm"
                    gradeLevel={grade}
                    palette={look.palette}
                    className="aspect-3/2 w-full rounded-md"
                  />
                  {GRADE_LABELS[grade]}
                </li>
              ),
            )}
          </ul>
        </ThemeScope>
      )}
    </div>
  );
}
