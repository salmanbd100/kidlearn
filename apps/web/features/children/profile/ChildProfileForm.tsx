"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import type { ChildProfileCreate, ChildProfileResponse } from "@kidlearn/types";
import {
  ChildProfileCreateSchema,
  defaultReadAloud,
  type GradeLevelValue,
  MAX_CHILD_AGE,
  MAX_CHILD_FIRST_NAME_LENGTH,
  MIN_CHILD_AGE,
} from "@kidlearn/types";
import { Button, Input, Label } from "@kidlearn/ui";
import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { listAvatars, listChildCharacters } from "@/features/parent/parent-api";
import {
  childWriteErrorKey,
  type FieldErrors,
  generalErrorKey,
  toFieldErrors,
} from "@/features/parent/parent-errors";
import type { ApiFailure, ApiResult } from "@/shared/api/api-client";
import { LoadingState } from "@/shared/components/LoadingState";
import { SegmentedField } from "@/shared/components/SegmentedField";
import { AvatarPicker, type AvatarPickerOption } from "./AvatarPicker";

/**
 * Class 1–3 at MVP (FR-CURR-02). The API accepts Class 4–5 too — they are data-only until Phase 2,
 * so a profile created another way still renders on its card.
 */
const GRADE_OPTIONS = [
  { value: "CLASS_1", labelKey: "form.gradeClass1" },
  { value: "CLASS_2", labelKey: "form.gradeClass2" },
  { value: "CLASS_3", labelKey: "form.gradeClass3" },
] as const;

const LANGUAGE_OPTIONS = [
  { value: "en", labelKey: "form.languageEn" },
  { value: "bn", labelKey: "form.languageBn" },
] as const;

type FormValues = {
  firstName: string;
  age: number;
  gradeLevel: string;
  preferredLanguage: string;
  readAloud: boolean;
  avatarCharacterId: string;
};

const EMPTY_VALUES: FormValues = {
  firstName: "",
  age: MIN_CHILD_AGE,
  gradeLevel: "CLASS_1",
  preferredLanguage: "en",
  readAloud: defaultReadAloud("CLASS_1"),
  avatarCharacterId: "",
};

export interface ChildProfileFormProps {
  /** Pre-fills the form for an edit. Absent means a new profile. */
  initial?: ChildProfileResponse;
  onSubmit: (
    values: ChildProfileCreate,
  ) => Promise<ApiResult<ChildProfileResponse>>;
  onSaved: (child: ChildProfileResponse) => void;
  submitLabel: string;
  /** Renders a cancel link when there is somewhere to go back to. */
  cancelHref?: string;
}

export function ChildProfileForm({
  initial,
  onSubmit,
  onSaved,
  submitLabel,
  cancelHref,
}: ChildProfileFormProps) {
  const { t } = useTranslation(PARENT_NAMESPACE);
  const fieldId = useId();

  const [values, setValues] = useState<FormValues>(() =>
    initial
      ? {
          firstName: initial.firstName,
          age: initial.age,
          gradeLevel: initial.gradeLevel,
          preferredLanguage: initial.preferredLanguage,
          readAloud: initial.readAloud,
          avatarCharacterId: initial.avatarCharacterId ?? "",
        }
      : EMPTY_VALUES,
  );
  // A new profile's switch follows the class until the parent sets it; a saved one never does (spec 43 D2).
  const [hasChosenReadAloud, setHasChosenReadAloud] = useState(
    initial !== undefined,
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<ApiFailure | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [avatars, setAvatars] = useState<AvatarPickerOption[]>([]);
  // Kept apart from `avatars`: an empty list must not read as "none exist" while loading or after a failure.
  const [avatarLoad, setAvatarLoad] = useState<
    | { status: "loading" }
    | { status: "loaded" }
    | { status: "failed"; failure: ApiFailure }
  >({ status: "loading" });
  const childId = initial?.id;

  const loadAvatars = useCallback(
    (isCurrent: () => boolean) => {
      setAvatarLoad({ status: "loading" });

      // Creation reads the starter set; editing reads this child's own list, which includes earned and locked characters.
      const load =
        childId === undefined
          ? listAvatars()
          : listChildCharacters(childId).then((result) =>
              result.ok
                ? { ok: true as const, data: result.data.characters }
                : result,
            );

      void load.then((result) => {
        if (!isCurrent()) return;
        if (result.ok) {
          setAvatars(result.data);
          setAvatarLoad({ status: "loaded" });
        } else {
          setAvatarLoad({ status: "failed", failure: result.error });
        }
      });
    },
    [childId],
  );

  useEffect(() => {
    let isCurrent = true;
    loadAvatars(() => isCurrent);
    return () => {
      isCurrent = false;
    };
  }, [loadAvatars]);

  /** Clears a field's error as soon as it changes, never adds one mid-typing. */
  const update = <TKey extends keyof FormValues>(
    key: TKey,
    value: FormValues[TKey],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) =>
      current[key] === undefined ? current : { ...current, [key]: undefined },
    );
    setFormError(undefined);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving) return;

    const parsed = ChildProfileCreateSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(toFieldErrors(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    setIsSaving(true);
    // `parsed.data`, not `values` — the trimmed, schema-shaped object.
    const result = await onSubmit(parsed.data);

    if (result.ok) {
      // Still saving as far as the parent can tell: `onSaved` refreshes the session and navigates away, which takes a
      // moment, and an idle button in that gap reads as "nothing happened".
      onSaved(result.data);
      return;
    }
    setIsSaving(false);
    setFormError(result.error);
  };

  /** Interpolation is per-field (name limit vs age bounds) from the schema's own constants, so a message never quotes a limit the validator does not enforce. */
  const ERROR_PARAMS: Record<string, Record<string, number>> = {
    firstName: { max: MAX_CHILD_FIRST_NAME_LENGTH },
    age: { min: MIN_CHILD_AGE, max: MAX_CHILD_AGE },
  };

  const errorFor = (field: keyof FormValues): string | undefined => {
    const key = fieldErrors[field];
    if (key === undefined) return undefined;
    return t(key, ERROR_PARAMS[field] ?? {});
  };

  const nameError = errorFor("firstName");
  const ageError = errorFor("age");
  const avatarError = errorFor("avatarCharacterId");

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${fieldId}-firstName`}>{t("form.firstName")}</Label>
        <Input
          id={`${fieldId}-firstName`}
          value={values.firstName}
          maxLength={MAX_CHILD_FIRST_NAME_LENGTH}
          autoComplete="off"
          aria-invalid={nameError !== undefined}
          aria-describedby={
            nameError === undefined
              ? `${fieldId}-firstName-hint`
              : `${fieldId}-firstName-error`
          }
          onChange={(event) => update("firstName", event.target.value)}
        />
        {nameError === undefined ? (
          <p
            id={`${fieldId}-firstName-hint`}
            className="text-muted-foreground text-sm"
          >
            {t("form.firstNameHint")}
          </p>
        ) : (
          <FieldError id={`${fieldId}-firstName-error`}>{nameError}</FieldError>
        )}
      </div>

      <AgeStepper
        value={values.age}
        error={ageError}
        onChange={(age) => update("age", age)}
      />

      <SegmentedField
        label={t("form.grade")}
        name="gradeLevel"
        value={values.gradeLevel}
        options={GRADE_OPTIONS.map(({ value, labelKey }) => ({
          value,
          label: t(labelKey),
        }))}
        onChange={(value) => {
          update("gradeLevel", value);
          if (!hasChosenReadAloud) {
            // The segmented field only offers GRADE_OPTIONS' values.
            update("readAloud", defaultReadAloud(value as GradeLevelValue));
          }
        }}
      />

      <SegmentedField
        label={t("form.language")}
        name="preferredLanguage"
        value={values.preferredLanguage}
        options={LANGUAGE_OPTIONS.map(({ value, labelKey }) => ({
          value,
          label: t(labelKey),
        }))}
        onChange={(value) => update("preferredLanguage", value)}
      />

      <div className="flex flex-col gap-1">
        {/* A native checkbox carries `role="switch"` and its checked state; the padded label is the 44px target (design.md §7). */}
        <label
          htmlFor={`${fieldId}-readAloud`}
          className="flex min-h-11 cursor-pointer items-center gap-3 py-1 font-medium text-foreground text-sm"
        >
          <input
            id={`${fieldId}-readAloud`}
            type="checkbox"
            role="switch"
            checked={values.readAloud}
            aria-checked={values.readAloud}
            aria-describedby={`${fieldId}-readAloud-hint`}
            onChange={(event) => {
              setHasChosenReadAloud(true);
              update("readAloud", event.target.checked);
            }}
            className="size-5 shrink-0 accent-(--primary) focus-ring"
          />
          <span>{t("form.readAloud")}</span>
        </label>
        <p
          id={`${fieldId}-readAloud-hint`}
          className="text-muted-foreground text-sm"
        >
          {t("form.readAloudHelp")}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-medium text-foreground text-sm">
          {t("form.avatar")}
        </span>
        {avatarLoad.status === "loading" ? (
          <LoadingState label={t("form.avatarLoading")} className="py-4" />
        ) : avatarLoad.status === "failed" ? (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-destructive text-sm">
              {t(generalErrorKey(avatarLoad.failure))}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => loadAvatars(() => true)}
            >
              {t("errors.retry")}
            </Button>
          </div>
        ) : (
          <AvatarPicker
            options={avatars}
            value={values.avatarCharacterId}
            isInvalid={avatarError !== undefined}
            describedById={
              avatarError === undefined
                ? `${fieldId}-avatar-hint`
                : `${fieldId}-avatar-error`
            }
            onChange={(id) => update("avatarCharacterId", id)}
          />
        )}
        {avatarError === undefined ? (
          <p
            id={`${fieldId}-avatar-hint`}
            className="text-muted-foreground text-sm"
          >
            {t("form.avatarHint")}
          </p>
        ) : (
          <FieldError id={`${fieldId}-avatar-error`}>{avatarError}</FieldError>
        )}
      </div>

      {formError !== undefined ? (
        <p role="alert" className="text-destructive text-sm">
          {/* A `409` that slipped past the hidden Add button becomes the same friendly note. */}
          {t(childWriteErrorKey(formError))}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {cancelHref !== undefined ? (
          <Button asChild variant="ghost">
            <Link href={cancelHref}>{t("form.cancel")}</Link>
          </Button>
        ) : null}
        <Button
          type="submit"
          isLoading={isSaving}
          loadingLabel={t("form.saving")}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="text-destructive text-sm">
      {children}
    </p>
  );
}

function AgeStepper({
  value,
  error,
  onChange,
}: {
  value: number;
  error: string | undefined;
  onChange: (age: number) => void;
}) {
  const { t } = useTranslation(PARENT_NAMESPACE);

  return (
    // A native `fieldset`/`legend`: the label is read before the controls without our own `aria-labelledby`.
    <fieldset className="flex flex-col gap-2 border-0 p-0">
      <legend className="mb-2 font-medium text-foreground text-sm">
        {t("form.age")}
      </legend>
      <div className="flex items-center gap-4">
        <StepperButton
          label={t("form.ageDecrease")}
          isDisabled={value <= MIN_CHILD_AGE}
          onPress={() => onChange(value - 1)}
        >
          <Minus aria-hidden="true" className="size-5" />
        </StepperButton>
        <output
          aria-live="polite"
          className="min-w-24 text-center font-semibold text-foreground text-lg"
        >
          {t("form.ageYears", { age: value })}
        </output>
        <StepperButton
          label={t("form.ageIncrease")}
          isDisabled={value >= MAX_CHILD_AGE}
          onPress={() => onChange(value + 1)}
        >
          <Plus aria-hidden="true" className="size-5" />
        </StepperButton>
      </div>
      {error !== undefined ? (
        <p role="alert" className="mt-2 text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function StepperButton({
  label,
  isDisabled,
  onPress,
  children,
}: {
  label: string;
  isDisabled: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      disabled={isDisabled}
      onClick={onPress}
    >
      {children}
    </Button>
  );
}
