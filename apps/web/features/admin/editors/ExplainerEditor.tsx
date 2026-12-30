"use client";

import type { Locale } from "@kidlearn/types";
import {
  countWords,
  DIAGRAM_KINDS,
  EXPLAINER_BODY_MAX_WORDS,
  EXPLAINER_CARD_BOUNDS,
  EXPLAINER_LAYOUTS,
  LOCALES,
} from "@kidlearn/types";
import {
  Button,
  Input,
  Label,
  SelectMenu,
  SelectMenuContent,
  SelectMenuItem,
  SelectMenuTrigger,
  Textarea,
  ThemeScope,
} from "@kidlearn/ui";
import { useState } from "react";
import { AdminFilterChip } from "@/features/admin/ui/AdminFilterChip";
import { LOCALE_LABELS } from "@/features/admin/ui/admin-labels";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";
import { FormDisclosure } from "@/features/admin/ui/FormDisclosure";
import { FormSection, LocalePair } from "@/features/admin/ui/FormSection";
import { optionValue } from "@/features/admin/ui/select-option";
import { ExplainerCard } from "@/features/lesson/explainer/ExplainerCard";
import { MediaPicker } from "../media/MediaPicker";
import {
  type CardDraft,
  type CardVisual,
  type DiagramDraft,
  emptyBar,
  emptyCallout,
  emptyCardDraft,
  type LocalizedDraft,
  moveCard,
  type ParsedExplainerDraft,
  starterDeck,
  visualForLayout,
  withBody,
  withNarrationUrl,
} from "./explainer-draft";
import type { IssueMap } from "./payload-issues";

const LAYOUT_LABELS: Record<CardDraft["layout"], string> = {
  "image-top": "Picture above the text",
  "image-left": "Picture beside the text",
  diagram: "Diagram",
  example: "Worked example",
};

const VISUAL_LABELS: Record<CardVisual, string> = {
  none: "Text only",
  image: "Picture",
  diagram: "Diagram",
};
const VISUALS = [
  "none",
  "image",
  "diagram",
] as const satisfies readonly CardVisual[];

const DIAGRAM_LABELS: Record<DiagramDraft["kind"], string> = {
  "number-line": "Number line",
  "ten-frame": "Ten frame",
  "fraction-bar": "Fraction bar",
  "labelled-image": "Labelled picture",
  "bar-chart": "Bar chart",
};

const FRAME_COUNTS = ["1", "2"] as const;

export interface ExplainerEditorProps {
  cards: CardDraft[];
  parsed: ParsedExplainerDraft;
  isBusy: boolean;
  onChange: (cards: CardDraft[]) => void;
}

/** The lesson's explainer deck (spec 44): 3–6 cards, with the child's own card component as the preview. */
export function ExplainerEditor({
  cards,
  parsed,
  isBusy,
  onChange,
}: ExplainerEditorProps) {
  const [previewLocale, setPreviewLocale] = useState<Locale>("en");
  const { issues } = parsed;

  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 rounded-(--radius) border border-border border-dashed p-4">
        <p className="text-muted-foreground text-sm">
          No explainer cards yet. A lesson cannot be published without 3–6 of
          them — they are the Explain step a child reads before the activity.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isBusy}
          onClick={() => onChange(starterDeck())}
        >
          Add explainer cards
        </Button>
      </div>
    );
  }

  function replace(index: number, card: CardDraft) {
    onChange(
      cards.map((current, position) => (position === index ? card : current)),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {cards.map((card, index) => (
        <CardFields
          // Not the card id: the author edits that, and a changing key would remount the field mid-typing.
          // biome-ignore lint/suspicious/noArrayIndexKey: every input is controlled, so a reorder loses nothing.
          key={index}
          card={card}
          index={index}
          count={cards.length}
          issues={issues}
          isBusy={isBusy}
          preview={
            <CardPreview
              card={parsed.previews[index]}
              index={index}
              locale={previewLocale}
              onLocaleChange={setPreviewLocale}
            />
          }
          onChange={(next) => replace(index, next)}
          onMove={(offset) => onChange(moveCard(cards, index, offset))}
          onRemove={() =>
            onChange(cards.filter((_card, position) => position !== index))
          }
        />
      ))}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isBusy || cards.length >= EXPLAINER_CARD_BOUNDS.max}
          onClick={() => onChange([...cards, emptyCardDraft(cards)])}
        >
          Add card
        </Button>
        <ConfirmButton
          size="sm"
          variant="ghost"
          disabled={isBusy}
          title={`Remove all ${cards.length} cards?`}
          description="Their text, pictures and narration are cleared from this form, and gone for good once you save the lesson. A lesson cannot be published without explainer cards."
          confirmLabel="Remove all cards"
          onConfirm={() => onChange([])}
        >
          Remove all cards
        </ConfirmButton>
      </div>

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
    </div>
  );
}

function CardPreview({
  card,
  index,
  locale,
  onLocaleChange,
}: {
  card: ParsedExplainerDraft["previews"][number] | undefined;
  index: number;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}) {
  return (
    <section
      aria-label={`Card ${index + 1} preview`}
      className="flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground text-sm">Preview</h3>
        <div className="flex gap-1.5">
          {LOCALES.map((one) => (
            <AdminFilterChip
              key={one}
              isSelected={locale === one}
              onClick={() => onLocaleChange(one)}
            >
              {LOCALE_LABELS[one]}
            </AdminFilterChip>
          ))}
        </div>
      </div>
      {/* Kid theme so the preview wears the palette a child sees. */}
      <ThemeScope
        theme="kid"
        className="rounded-(--radius) border border-border bg-background p-4"
      >
        {card ? (
          // The width `ExplainStep` gives a card.
          <div className="mx-auto max-w-3xl">
            <ExplainerCard card={card} locale={locale} />
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">
            Card {index + 1} appears here once it is valid.
          </p>
        )}
      </ThemeScope>
    </section>
  );
}

function CardFields({
  card,
  index,
  count,
  issues,
  isBusy,
  preview,
  onChange,
  onMove,
  onRemove,
}: {
  card: CardDraft;
  index: number;
  count: number;
  issues: IssueMap;
  isBusy: boolean;
  preview: React.ReactNode;
  onChange: (card: CardDraft) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}) {
  const at = ["cards", index] as const;
  const prefix = `card-${index}`;
  const update = (change: Partial<CardDraft>) =>
    onChange({ ...card, ...change });

  return (
    <FormSection
      title={`Card ${index + 1}`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isBusy || index === 0}
            aria-label={`Move card ${index + 1} up`}
            onClick={() => onMove(-1)}
          >
            Move up
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isBusy || index === count - 1}
            aria-label={`Move card ${index + 1} down`}
            onClick={() => onMove(1)}
          >
            Move down
          </Button>
          <ConfirmButton
            size="sm"
            variant="ghost"
            disabled={isBusy || count <= EXPLAINER_CARD_BOUNDS.min}
            aria-label={`Remove card ${index + 1}`}
            title={`Remove card ${index + 1}?`}
            description="Its text, picture and narration in both languages are cleared from this form, and gone for good once you save the lesson."
            confirmLabel="Remove card"
            onConfirm={onRemove}
          >
            Remove
          </ConfirmButton>
        </div>
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${prefix}-layout`}>Layout</Label>
        <SelectMenu
          value={card.layout}
          disabled={isBusy}
          onValueChange={(value) => {
            const layout = optionValue(EXPLAINER_LAYOUTS, value, card.layout);
            update({ layout, visual: visualForLayout(layout, card.visual) });
          }}
        >
          <SelectMenuTrigger id={`${prefix}-layout`} size="sm" />
          <SelectMenuContent>
            {EXPLAINER_LAYOUTS.map((layout) => (
              <SelectMenuItem key={layout} value={layout}>
                {LAYOUT_LABELS[layout]}
              </SelectMenuItem>
            ))}
          </SelectMenuContent>
        </SelectMenu>
      </div>

      <LocalePair>
        {LOCALES.map((locale) => (
          <div key={locale} className="flex min-w-0 flex-col gap-3">
            <Field
              id={`${prefix}-title-${locale}`}
              label={`Title (${LOCALE_LABELS[locale]})`}
              value={card.title[locale]}
              error={issues.at([...at, "title", locale])}
              isDisabled={isBusy}
              onChange={(value) =>
                update({ title: { ...card.title, [locale]: value } })
              }
            />
            <BodyField
              id={`${prefix}-body-${locale}`}
              locale={locale}
              value={card.body[locale]}
              error={issues.at([...at, "body", locale])}
              isDisabled={isBusy}
              onChange={(value) => onChange(withBody(card, locale, value))}
            />
            <Field
              id={`${prefix}-key-term-${locale}`}
              label={`Word to know, optional (${LOCALE_LABELS[locale]})`}
              value={card.keyTerm[locale]}
              error={issues.at([...at, "keyTerm", locale])}
              isDisabled={isBusy}
              onChange={(value) =>
                update({ keyTerm: { ...card.keyTerm, [locale]: value } })
              }
            />
          </div>
        ))}
      </LocalePair>
      {issues.at([...at, "keyTerm"]) ? (
        <p role="alert" className="text-destructive text-xs">
          {issues.at([...at, "keyTerm"])}
        </p>
      ) : null}

      {card.layout === "example" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${prefix}-visual`}>Beside the example</Label>
          <SelectMenu
            value={card.visual}
            disabled={isBusy}
            onValueChange={(value) =>
              update({ visual: optionValue(VISUALS, value, card.visual) })
            }
          >
            <SelectMenuTrigger id={`${prefix}-visual`} size="sm" />
            <SelectMenuContent>
              {VISUALS.map((visual) => (
                <SelectMenuItem key={visual} value={visual}>
                  {VISUAL_LABELS[visual]}
                </SelectMenuItem>
              ))}
            </SelectMenuContent>
          </SelectMenu>
        </div>
      ) : null}

      {card.visual === "image" ? (
        <ImageFields
          id={`${prefix}-image`}
          url={card.imageUrl}
          alt={card.imageAlt}
          issues={issues}
          path={[...at, "image"]}
          isBusy={isBusy}
          onUrl={(imageUrl) => update({ imageUrl })}
          onAlt={(imageAlt) => update({ imageAlt })}
        />
      ) : null}
      {card.visual === "diagram" ? (
        <DiagramFields
          id={`${prefix}-diagram`}
          draft={card.diagram}
          issues={issues}
          path={[...at, "diagram"]}
          isBusy={isBusy}
          onChange={(diagram) => update({ diagram })}
        />
      ) : null}
      {(issues.at([...at, "image"]) ??
      issues.at([...at, "diagram"]) ??
      issues.at([...at, "listImages"])) ? (
        <p role="alert" className="text-destructive text-xs">
          {issues.at([...at, "image"]) ??
            issues.at([...at, "diagram"]) ??
            issues.at([...at, "listImages"])}
        </p>
      ) : null}

      <FormDisclosure
        title="Narration and card id"
        isInitiallyOpen={LOCALES.some(
          (locale) => card.narrationUrl[locale] !== "",
        )}
        hasError={
          issues.at([...at, "id"]) !== undefined ||
          issues.under([...at, "narration"]) !== undefined
        }
      >
        <LocalePair>
          {LOCALES.map((locale) => (
            <MediaPicker
              key={locale}
              id={`${prefix}-narration-${locale}`}
              label={`Narration (${LOCALE_LABELS[locale]})`}
              kind="audio"
              language={locale}
              value={card.narrationUrl[locale]}
              isDisabled={isBusy}
              error={issues.under([...at, "narration", locale])}
              onChange={(asset) =>
                onChange(withNarrationUrl(card, locale, asset?.url ?? ""))
              }
            />
          ))}
        </LocalePair>
        <Field
          id={`${prefix}-id`}
          label="Card id"
          value={card.id}
          error={issues.at([...at, "id"])}
          isDisabled={isBusy}
          onChange={(id) => update({ id })}
        />
      </FormDisclosure>

      {preview}
    </FormSection>
  );
}

function BodyField({
  id,
  locale,
  value,
  error,
  isDisabled,
  onChange,
}: {
  id: string;
  locale: Locale;
  value: string;
  error?: string;
  isDisabled: boolean;
  onChange: (value: string) => void;
}) {
  const words = countWords(value);
  const countId = `${id}-count`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Text ({LOCALE_LABELS[locale]})</Label>
      <Textarea
        size="sm"
        id={id}
        rows={3}
        value={value}
        disabled={isDisabled}
        aria-invalid={error !== undefined}
        aria-describedby={countId}
        onChange={(event) => onChange(event.target.value)}
      />
      <p
        id={countId}
        className={
          words > EXPLAINER_BODY_MAX_WORDS
            ? "text-destructive text-xs"
            : "text-muted-foreground text-xs"
        }
      >
        {words} / {EXPLAINER_BODY_MAX_WORDS} words
      </p>
      {error ? (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ImageFields({
  id,
  url,
  alt,
  issues,
  path,
  isBusy,
  onUrl,
  onAlt,
}: {
  id: string;
  url: string;
  alt: LocalizedDraft;
  issues: IssueMap;
  path: readonly (string | number)[];
  isBusy: boolean;
  onUrl: (url: string) => void;
  onAlt: (alt: LocalizedDraft) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <MediaPicker
        id={id}
        label="Picture"
        kind="image"
        value={url}
        isDisabled={isBusy}
        error={issues.under([...path, "url"])}
        onChange={(asset) => onUrl(asset?.url ?? "")}
      />
      <LocalePair>
        {" "}
        {LOCALES.map((locale) => (
          <Field
            key={locale}
            id={`${id}-alt-${locale}`}
            label={`Picture description (${LOCALE_LABELS[locale]})`}
            value={alt[locale]}
            error={
              issues.at([...path, "alt", locale]) ?? issues.at([...path, "alt"])
            }
            isDisabled={isBusy}
            onChange={(value) => onAlt({ ...alt, [locale]: value })}
          />
        ))}
      </LocalePair>
    </div>
  );
}

function DiagramFields({
  id,
  draft,
  issues,
  path,
  isBusy,
  onChange,
}: {
  id: string;
  draft: DiagramDraft;
  issues: IssueMap;
  path: readonly (string | number)[];
  isBusy: boolean;
  onChange: (draft: DiagramDraft) => void;
}) {
  const update = (change: Partial<DiagramDraft>) =>
    onChange({ ...draft, ...change });
  const field = (
    key: keyof DiagramDraft & string,
    label: string,
    issuePath: (string | number)[] = [key],
  ) => (
    <Field
      id={`${id}-${key}`}
      label={label}
      value={String(draft[key])}
      error={issues.under([...path, ...issuePath])}
      isDisabled={isBusy}
      onChange={(value) => update({ [key]: value })}
    />
  );

  return (
    <div className="flex flex-col gap-3 rounded-(--radius) bg-muted/40 p-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-kind`}>Diagram</Label>
        <SelectMenu
          value={draft.kind}
          disabled={isBusy}
          onValueChange={(value) =>
            update({ kind: optionValue(DIAGRAM_KINDS, value, draft.kind) })
          }
        >
          <SelectMenuTrigger id={`${id}-kind`} size="sm" />
          <SelectMenuContent>
            {DIAGRAM_KINDS.map((kind) => (
              <SelectMenuItem key={kind} value={kind}>
                {DIAGRAM_LABELS[kind]}
              </SelectMenuItem>
            ))}
          </SelectMenuContent>
        </SelectMenu>
      </div>

      {draft.kind === "number-line" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {field("min", "From")}
          {field("max", "To")}
          {field("step", "Step")}
          {field("marks", "Marked, comma separated")}
          {field("highlight", "Highlighted, comma separated")}
          {field("jumps", "Hops, e.g. 7 to 10, 2 to 5")}
        </div>
      ) : null}

      {draft.kind === "ten-frame" ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-frames`}>Frames</Label>
            <SelectMenu
              value={draft.frames}
              disabled={isBusy}
              onValueChange={(value) =>
                update({
                  frames: optionValue(FRAME_COUNTS, value, draft.frames),
                })
              }
            >
              <SelectMenuTrigger id={`${id}-frames`} size="sm" />
              <SelectMenuContent>
                {FRAME_COUNTS.map((count) => (
                  <SelectMenuItem key={count} value={count}>
                    {count}
                  </SelectMenuItem>
                ))}
              </SelectMenuContent>
            </SelectMenu>
          </div>
          {field("filled", "Counters")}
          {field("colourSplit", "Second colour from counter, optional")}
        </div>
      ) : null}

      {draft.kind === "fraction-bar" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {field("parts", "Equal parts")}
          {field("shaded", "Shaded")}
          {field("compareParts", "Compare with: parts, optional", [
            "compareWith",
            "parts",
          ])}
          {field("compareShaded", "Compare with: shaded, optional", [
            "compareWith",
            "shaded",
          ])}
        </div>
      ) : null}

      {draft.kind === "labelled-image" ? (
        <>
          <ImageFields
            id={`${id}-image`}
            url={draft.imageUrl}
            alt={draft.imageAlt}
            issues={issues}
            path={[...path, "image"]}
            isBusy={isBusy}
            onUrl={(imageUrl) => update({ imageUrl })}
            onAlt={(imageAlt) => update({ imageAlt })}
          />
          {draft.labels.map((label, index) => {
            const replaceLabel = (change: Partial<typeof label>) =>
              update({
                labels: draft.labels.map((current, position) =>
                  position === index ? { ...current, ...change } : current,
                ),
              });
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: a callout is numbered by its position.
              <div key={index} className="grid gap-3 sm:grid-cols-4">
                <Field
                  id={`${id}-label-${index}-x`}
                  label={`Label ${index + 1} across (0–1)`}
                  value={label.x}
                  error={issues.at([...path, "labels", index, "x"])}
                  isDisabled={isBusy}
                  onChange={(x) => replaceLabel({ x })}
                />
                <Field
                  id={`${id}-label-${index}-y`}
                  label={`Label ${index + 1} down (0–1)`}
                  value={label.y}
                  error={issues.at([...path, "labels", index, "y"])}
                  isDisabled={isBusy}
                  onChange={(y) => replaceLabel({ y })}
                />
                {LOCALES.map((locale) => (
                  <Field
                    key={locale}
                    id={`${id}-label-${index}-${locale}`}
                    label={`Label ${index + 1} (${LOCALE_LABELS[locale]})`}
                    value={label.text[locale]}
                    error={issues.at([
                      ...path,
                      "labels",
                      index,
                      "text",
                      locale,
                    ])}
                    isDisabled={isBusy}
                    onChange={(value) =>
                      replaceLabel({ text: { ...label.text, [locale]: value } })
                    }
                  />
                ))}
              </div>
            );
          })}
          <ListButtons
            noun="label"
            isBusy={isBusy}
            canAdd={draft.labels.length < 6}
            canRemove={draft.labels.length > 1}
            onAdd={() => update({ labels: [...draft.labels, emptyCallout()] })}
            onRemove={() => update({ labels: draft.labels.slice(0, -1) })}
          />
        </>
      ) : null}

      {draft.kind === "bar-chart" ? (
        <>
          {draft.bars.map((bar, index) => {
            const replaceBar = (change: Partial<typeof bar>) =>
              update({
                bars: draft.bars.map((current, position) =>
                  position === index ? { ...current, ...change } : current,
                ),
              });
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: bars have no identity beyond their order.
              <div key={index} className="grid gap-3 sm:grid-cols-3">
                {LOCALES.map((locale) => (
                  <Field
                    key={locale}
                    id={`${id}-bar-${index}-${locale}`}
                    label={`Bar ${index + 1} (${LOCALE_LABELS[locale]})`}
                    value={bar.label[locale]}
                    error={issues.at([...path, "bars", index, "label", locale])}
                    isDisabled={isBusy}
                    onChange={(value) =>
                      replaceBar({ label: { ...bar.label, [locale]: value } })
                    }
                  />
                ))}
                <Field
                  id={`${id}-bar-${index}-value`}
                  label={`Bar ${index + 1} value`}
                  value={bar.value}
                  error={issues.at([...path, "bars", index, "value"])}
                  isDisabled={isBusy}
                  onChange={(value) => replaceBar({ value })}
                />
              </div>
            );
          })}
          <ListButtons
            noun="bar"
            isBusy={isBusy}
            canAdd={draft.bars.length < 6}
            canRemove={draft.bars.length > 2}
            onAdd={() => update({ bars: [...draft.bars, emptyBar()] })}
            onRemove={() => update({ bars: draft.bars.slice(0, -1) })}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            {field("barMax", "Axis top, optional", ["max"])}
            {LOCALES.map((locale) => (
              <Field
                key={locale}
                id={`${id}-unit-${locale}`}
                label={`Unit, optional (${LOCALE_LABELS[locale]})`}
                value={draft.unit[locale]}
                error={issues.at([...path, "unit", locale])}
                isDisabled={isBusy}
                onChange={(value) =>
                  update({ unit: { ...draft.unit, [locale]: value } })
                }
              />
            ))}
          </div>
        </>
      ) : null}

      <LocalePair>
        {" "}
        {LOCALES.map((locale) => (
          <Field
            key={locale}
            id={`${id}-caption-${locale}`}
            label={`Caption read to screen readers, optional (${LOCALE_LABELS[locale]})`}
            value={draft.caption[locale]}
            error={issues.at([...path, "caption", locale])}
            isDisabled={isBusy}
            onChange={(value) =>
              update({ caption: { ...draft.caption, [locale]: value } })
            }
          />
        ))}
      </LocalePair>

      {issues.at([...path]) ? (
        <p role="alert" className="text-destructive text-xs">
          {issues.at([...path])}
        </p>
      ) : null}
    </div>
  );
}

function ListButtons({
  noun,
  isBusy,
  canAdd,
  canRemove,
  onAdd,
  onRemove,
}: {
  noun: string;
  isBusy: boolean;
  canAdd: boolean;
  canRemove: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isBusy || !canAdd}
        onClick={onAdd}
      >
        Add {noun}
      </Button>
      <ConfirmButton
        size="sm"
        variant="ghost"
        disabled={isBusy || !canRemove}
        title={`Remove the last ${noun}?`}
        description={`What you entered for that ${noun} is cleared from this form, and gone for good once you save the lesson.`}
        confirmLabel={`Remove ${noun}`}
        onConfirm={onRemove}
      >
        Remove last {noun}
      </ConfirmButton>
    </div>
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
