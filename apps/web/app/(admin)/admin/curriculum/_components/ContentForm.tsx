"use client";

import type {
  AdminSubject,
  AdminTopic,
  GradeLevelValue,
  Locale,
  SubjectIcon as SubjectIconKey,
} from "@kidlearn/types";
import { LOCALES, SUBJECT_ICONS } from "@kidlearn/types";
import {
  Button,
  DialogFooter,
  Input,
  Label,
  SelectMenu,
  SelectMenuContent,
  SelectMenuItem,
  SelectMenuTrigger,
} from "@kidlearn/ui";
import { type FormEvent, useState } from "react";
import type { ContentDraft } from "@/features/admin/api/content-api";
import {
  LOCALE_LABELS,
  SUBJECT_ICON_LABELS,
} from "@/features/admin/ui/admin-labels";
import { optionValue } from "@/features/admin/ui/select-option";
import { SubjectIcon } from "@/features/content/SubjectIcon";
import { subjectGradientStyle } from "@/features/content/subject-gradient";
import { GradeLevelPicker } from "./GradeLevelPicker";
import { LocaleTabs } from "./LocaleTabs";

export type NameOnlyResource = "subjects" | "topics";

type Existing = AdminSubject | AdminTopic;

export interface ContentFormProps {
  resource: NameOnlyResource;
  existing?: Existing;
  subjectId?: string;
  isBusy: boolean;
  error?: string;
  onSubmit: (draft: ContentDraft) => void;
  onCancel: () => void;
}

interface SubjectLook {
  palette: Record<string, string>;
  icon: SubjectIconKey;
}

/** Content data, not theme tokens: what a new subject starts from until its author picks. */
const NEW_SUBJECT_LOOK: SubjectLook = {
  palette: { primary: "#00695C", secondary: "#80CBC4" },
  icon: "book",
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
  subjectId,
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
    existing?.gradeLevels ?? [],
  );
  const [look, setLook] = useState(() => initialLook(existing));
  const [activeLocale, setActiveLocale] = useState<Locale>("en");
  const [fieldError, setFieldError] = useState<string>();

  const isEditing = existing !== undefined;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const missing = LOCALES.find(
      (locale) => translations[locale].trim() === "",
    );
    if (missing !== undefined) {
      setActiveLocale(missing);
      setFieldError(
        `Add the ${LOCALE_LABELS[missing]} name a child sees before saving.`,
      );
      return;
    }

    setFieldError(undefined);

    const draft: ContentDraft = {
      name,
      translations,
      ...(isEditing ? {} : { slug }),
      gradeLevels,
      ...(resource === "subjects" ? look : {}),
      ...(resource === "topics" && !isEditing ? { subjectId } : {}),
    };

    onSubmit(draft);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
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
          What this list and the audit trail show. Children see the translations
          below.
        </p>
      </div>

      <LocaleTabs
        active={activeLocale}
        onActiveChange={setActiveLocale}
        render={(locale) => (
          <div className="flex flex-col gap-1.5">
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
        )}
      />

      <GradeLevelPicker
        value={gradeLevels}
        onChange={setGradeLevels}
        isBusy={isBusy}
      />

      {resource === "subjects" ? (
        <SubjectLookFields look={look} onChange={setLook} isBusy={isBusy} />
      ) : null}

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
          disabled={gradeLevels.length === 0}
          isLoading={isBusy}
        >
          {isEditing ? "Save" : "Create draft"}
        </Button>
      </DialogFooter>
    </form>
  );
}

const COLOURS = [
  { key: "primary", label: "First colour" },
  { key: "secondary", label: "Second colour" },
] as const;

function SubjectLookFields({
  look,
  onChange,
  isBusy,
}: {
  look: SubjectLook;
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
            <SelectMenuTrigger id="content-icon" size="sm" />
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
      <p className="text-muted-foreground text-xs">
        How the subject looks on a child's home page. The character in its
        lessons is attached from the Media page.
      </p>
    </div>
  );
}
