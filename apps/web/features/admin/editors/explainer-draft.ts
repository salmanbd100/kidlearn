import type {
  DiagramKind,
  DiagramSpec,
  Explainer,
  ExplainerCard,
  ExplainerLayout,
  ImageAssetRef,
  Locale,
  NarrationTimings,
} from "@kidlearn/types";
import {
  EXPLAINER_CARD_BOUNDS,
  ExplainerCardSchema,
  ExplainerSchema,
  LOCALES,
  SCHEMA_VERSION,
} from "@kidlearn/types";
import { type IssueMap, toIssueMap } from "./payload-issues";

export type LocalizedDraft = Record<Locale, string>;

/** What sits beside the text. Image layouts force `image`, `diagram` forces `diagram`; an example picks. */
export type CardVisual = "none" | "image" | "diagram";

export interface CalloutDraft {
  x: string;
  y: string;
  text: LocalizedDraft;
}

export interface BarDraft {
  label: LocalizedDraft;
  value: string;
}

/** Every kind's fields at once, as typed text, so switching kind keeps what the author entered. */
export interface DiagramDraft {
  kind: DiagramKind;
  caption: LocalizedDraft;
  min: string;
  max: string;
  step: string;
  /** Comma separated, e.g. `3, 7`. */
  marks: string;
  highlight: string;
  /** Comma separated hops, each `from to to`, e.g. `7 to 10, 2 to 5`. */
  jumps: string;
  frames: "1" | "2";
  filled: string;
  colourSplit: string;
  parts: string;
  shaded: string;
  compareParts: string;
  compareShaded: string;
  imageUrl: string;
  imageAlt: LocalizedDraft;
  labels: CalloutDraft[];
  bars: BarDraft[];
  barMax: string;
  unit: LocalizedDraft;
}

export interface CardDraft {
  id: string;
  layout: ExplainerLayout;
  visual: CardVisual;
  title: LocalizedDraft;
  body: LocalizedDraft;
  keyTerm: LocalizedDraft;
  imageUrl: string;
  imageAlt: LocalizedDraft;
  /** A list's drawn pictures: carried through untouched, since only a content file sets them. */
  listImages: ImageAssetRef[] | undefined;
  /** Carried through in the same way, until the author gives the card another picture. */
  emoji: string | undefined;
  narrationUrl: LocalizedDraft;
  /** Carried through untouched; dropped for a locale once its body or clip changes, since the spans index the old text. */
  narrationTimings: Partial<Record<Locale, NarrationTimings>>;
  diagram: DiagramDraft;
}

const emptyLocalized = (): LocalizedDraft => ({ en: "", bn: "" });

export function emptyDiagramDraft(
  kind: DiagramKind = "number-line",
): DiagramDraft {
  return {
    kind,
    caption: emptyLocalized(),
    min: "0",
    max: "10",
    step: "1",
    marks: "",
    highlight: "",
    jumps: "",
    frames: "1",
    filled: "",
    colourSplit: "",
    parts: "",
    shaded: "",
    compareParts: "",
    compareShaded: "",
    imageUrl: "",
    imageAlt: emptyLocalized(),
    labels: [emptyCallout()],
    bars: [emptyBar(), emptyBar()],
    barMax: "",
    unit: emptyLocalized(),
  };
}

export const emptyCallout = (): CalloutDraft => ({
  x: "0.5",
  y: "0.5",
  text: emptyLocalized(),
});

export const emptyBar = (): BarDraft => ({
  label: emptyLocalized(),
  value: "",
});

export function visualForLayout(
  layout: ExplainerLayout,
  current: CardVisual,
): CardVisual {
  switch (layout) {
    case "image-left":
    case "image-top":
      return "image";
    case "diagram":
      return "diagram";
    case "example":
      return current;
  }
}

export function emptyCardDraft(cards: readonly CardDraft[]): CardDraft {
  const taken = new Set(cards.map((card) => card.id));
  let index = cards.length + 1;
  while (taken.has(`card-${index}`)) index += 1;
  return {
    id: `card-${index}`,
    layout: "image-top",
    visual: "image",
    title: emptyLocalized(),
    body: emptyLocalized(),
    keyTerm: emptyLocalized(),
    imageUrl: "",
    imageAlt: emptyLocalized(),
    listImages: undefined,
    emoji: undefined,
    narrationUrl: emptyLocalized(),
    narrationTimings: {},
    diagram: emptyDiagramDraft(),
  };
}

/** A new explainer starts at the minimum deck size, so the author fills cards rather than counting them. */
export function starterDeck(): CardDraft[] {
  const cards: CardDraft[] = [];
  while (cards.length < EXPLAINER_CARD_BOUNDS.min)
    cards.push(emptyCardDraft(cards));
  return cards;
}

export function withBody(
  card: CardDraft,
  locale: Locale,
  text: string,
): CardDraft {
  const { [locale]: _stale, ...timings } = card.narrationTimings;
  return {
    ...card,
    body: { ...card.body, [locale]: text },
    narrationTimings: timings,
  };
}

export function withNarrationUrl(
  card: CardDraft,
  locale: Locale,
  url: string,
): CardDraft {
  const { [locale]: _stale, ...timings } = card.narrationTimings;
  return {
    ...card,
    narrationUrl: { ...card.narrationUrl, [locale]: url },
    narrationTimings: timings,
  };
}

export function moveCard(
  cards: readonly CardDraft[],
  index: number,
  offset: -1 | 1,
): CardDraft[] {
  const target = index + offset;
  if (target < 0 || target >= cards.length) return [...cards];
  const next = [...cards];
  const [moved] = next.splice(index, 1);
  if (moved !== undefined) next.splice(target, 0, moved);
  return next;
}

/** Drops empty locales so Zod reports the missing one, and the whole field when both are empty. */
function localizedText(text: LocalizedDraft) {
  if (LOCALES.every((locale) => text[locale] === "")) return undefined;
  return Object.fromEntries(
    LOCALES.filter((locale) => text[locale] !== "").map((locale) => [
      locale,
      text[locale],
    ]),
  );
}

const optional = <TValue>(key: string, value: TValue | undefined) =>
  value === undefined ? {} : { [key]: value };

/** Empty stays absent so Zod says "Required"; anything else becomes a number, `NaN` included, so a typo is reported. */
function numberField(text: string): number | undefined {
  return text.trim() === "" ? undefined : Number(text.trim());
}

function numberList(text: string): number[] | undefined {
  const entries = text
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.length === 0 ? undefined : entries.map(Number);
}

const JUMP = /^(-?\d+)\s*(?:to|->|→)\s*(-?\d+)$/u;

function jumpList(text: string) {
  const entries = text
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length === 0) return undefined;
  return entries.map((entry) => {
    const match = JUMP.exec(entry);
    return match
      ? { from: Number(match[1]), to: Number(match[2]) }
      : { from: Number.NaN, to: Number.NaN };
  });
}

export function compileDiagram(draft: DiagramDraft): unknown {
  const caption = optional("caption", localizedText(draft.caption));
  switch (draft.kind) {
    case "number-line":
      return {
        kind: draft.kind,
        ...optional("min", numberField(draft.min)),
        ...optional("max", numberField(draft.max)),
        ...optional("step", numberField(draft.step)),
        ...optional("marks", numberList(draft.marks)),
        ...optional("jumps", jumpList(draft.jumps)),
        ...optional("highlight", numberList(draft.highlight)),
        ...caption,
      };
    case "ten-frame":
      return {
        kind: draft.kind,
        frames: Number(draft.frames),
        ...optional("filled", numberField(draft.filled)),
        ...optional("colourSplit", numberField(draft.colourSplit)),
        ...caption,
      };
    case "fraction-bar": {
      const compareParts = numberField(draft.compareParts);
      const compareShaded = numberField(draft.compareShaded);
      const hasCompare =
        compareParts !== undefined || compareShaded !== undefined;
      return {
        kind: draft.kind,
        ...optional("parts", numberField(draft.parts)),
        ...optional("shaded", numberField(draft.shaded)),
        ...(hasCompare
          ? {
              compareWith: {
                ...optional("parts", compareParts),
                ...optional("shaded", compareShaded),
              },
            }
          : {}),
        ...caption,
      };
    }
    case "labelled-image":
      return {
        kind: draft.kind,
        // Emitted even when empty, so the message lands on the picker rather than nowhere.
        image: {
          kind: "image",
          url: draft.imageUrl,
          ...optional("alt", localizedText(draft.imageAlt)),
        },
        labels: draft.labels.map((label) => ({
          ...optional("x", numberField(label.x)),
          ...optional("y", numberField(label.y)),
          ...optional("text", localizedText(label.text)),
        })),
        ...caption,
      };
    case "bar-chart":
      return {
        kind: draft.kind,
        bars: draft.bars.map((bar) => ({
          ...optional("label", localizedText(bar.label)),
          ...optional("value", numberField(bar.value)),
        })),
        ...optional("max", numberField(draft.barMax)),
        ...optional("unit", localizedText(draft.unit)),
        ...caption,
      };
  }
}

function compileNarration(card: CardDraft) {
  const entries = LOCALES.filter(
    (locale) => card.narrationUrl[locale] !== "",
  ).map((locale) => {
    const timings = card.narrationTimings[locale];
    return [
      locale,
      {
        audio: { kind: "audio", url: card.narrationUrl[locale] },
        ...optional("timings", timings),
      },
    ] as const;
  });
  return entries.length === 0 ? undefined : Object.fromEntries(entries);
}

export function compileCard(card: CardDraft): unknown {
  return {
    id: card.id,
    layout: card.layout,
    title: localizedText(card.title) ?? {},
    body: localizedText(card.body) ?? {},
    ...(card.visual === "image"
      ? {
          image: {
            kind: "image",
            url: card.imageUrl,
            ...optional("alt", localizedText(card.imageAlt)),
          },
        }
      : {}),
    ...(card.visual === "diagram"
      ? { diagram: compileDiagram(card.diagram) }
      : {}),
    ...optional("listImages", card.listImages),
    ...optional("emoji", card.visual === "none" ? card.emoji : undefined),
    ...optional("narration", compileNarration(card)),
    ...optional("keyTerm", localizedText(card.keyTerm)),
  };
}

export function compileExplainer(cards: readonly CardDraft[]): unknown {
  return { schemaVersion: SCHEMA_VERSION, cards: cards.map(compileCard) };
}

/** Every path the editor renders an input for, so `toIssueMap` can place messages. */
export function knownExplainerPaths(cards: readonly CardDraft[]): string[] {
  const localized = (prefix: string) => [
    prefix,
    ...LOCALES.map((locale) => `${prefix}.${locale}`),
  ];
  return cards.flatMap((card, index) => {
    const at = `cards.${index}`;
    const diagram = `${at}.diagram`;
    return [
      at,
      `${at}.id`,
      `${at}.layout`,
      ...localized(`${at}.title`),
      ...localized(`${at}.body`),
      ...localized(`${at}.keyTerm`),
      `${at}.image`,
      `${at}.image.url`,
      `${at}.listImages`,
      ...localized(`${at}.image.alt`),
      `${at}.narration`,
      ...LOCALES.flatMap((locale) => [
        `${at}.narration.${locale}`,
        `${at}.narration.${locale}.audio.url`,
      ]),
      diagram,
      ...[
        "min",
        "max",
        "step",
        "marks",
        "jumps",
        "highlight",
        "frames",
        "filled",
        "colourSplit",
        "parts",
        "shaded",
        "compareWith",
        "compareWith.parts",
        "compareWith.shaded",
        "image",
        "image.url",
        "labels",
        "bars",
        "max",
      ].map((field) => `${diagram}.${field}`),
      ...localized(`${diagram}.caption`),
      ...localized(`${diagram}.image.alt`),
      ...localized(`${diagram}.unit`),
      ...card.diagram.labels.flatMap((_label, label) => [
        `${diagram}.labels.${label}`,
        `${diagram}.labels.${label}.x`,
        `${diagram}.labels.${label}.y`,
        ...localized(`${diagram}.labels.${label}.text`),
      ]),
      ...card.diagram.bars.flatMap((_bar, bar) => [
        `${diagram}.bars.${bar}`,
        `${diagram}.bars.${bar}.value`,
        ...localized(`${diagram}.bars.${bar}.label`),
      ]),
    ];
  });
}

export interface ParsedExplainerDraft {
  /** The payload to send: `null` when the lesson has no cards, `undefined` while the deck is invalid. */
  explainer: Explainer | null | undefined;
  issues: IssueMap;
  /** Each card parsed alone, for a preview that shows the cards that are ready while others are not. */
  previews: (ExplainerCard | undefined)[];
}

export function parseExplainerDraft(
  cards: readonly CardDraft[],
): ParsedExplainerDraft {
  if (cards.length === 0) {
    return { explainer: null, issues: toIssueMap([]), previews: [] };
  }
  const compiled = cards.map(compileCard);
  const previews = compiled.map((card) => {
    const parsed = ExplainerCardSchema.safeParse(card);
    return parsed.success ? parsed.data : undefined;
  });
  const parsed = ExplainerSchema.safeParse({
    schemaVersion: SCHEMA_VERSION,
    cards: compiled,
  });
  return parsed.success
    ? { explainer: parsed.data, issues: toIssueMap([]), previews }
    : {
        explainer: undefined,
        issues: toIssueMap(parsed.error.issues, [
          "cards",
          ...knownExplainerPaths(cards),
        ]),
        previews,
      };
}

function toLocalizedDraft(text: { en: string; bn: string } | undefined) {
  return { en: text?.en ?? "", bn: text?.bn ?? "" };
}

function draftFromDiagram(spec: DiagramSpec | undefined): DiagramDraft {
  const draft = emptyDiagramDraft(spec?.kind);
  if (spec === undefined) return draft;
  const text = (value: number | undefined) =>
    value === undefined ? "" : String(value);
  const withCaption = { ...draft, caption: toLocalizedDraft(spec.caption) };
  switch (spec.kind) {
    case "number-line":
      return {
        ...withCaption,
        min: String(spec.min),
        max: String(spec.max),
        step: String(spec.step),
        marks: (spec.marks ?? []).join(", "),
        highlight: (spec.highlight ?? []).join(", "),
        jumps: (spec.jumps ?? [])
          .map((jump) => `${jump.from} to ${jump.to}`)
          .join(", "),
      };
    case "ten-frame":
      return {
        ...withCaption,
        frames: spec.frames === 2 ? "2" : "1",
        filled: String(spec.filled),
        colourSplit: text(spec.colourSplit),
      };
    case "fraction-bar":
      return {
        ...withCaption,
        parts: String(spec.parts),
        shaded: String(spec.shaded),
        compareParts: text(spec.compareWith?.parts),
        compareShaded: text(spec.compareWith?.shaded),
      };
    case "labelled-image":
      return {
        ...withCaption,
        imageUrl: spec.image.url,
        imageAlt: toLocalizedDraft(spec.image.alt),
        labels: spec.labels.map((label) => ({
          x: String(label.x),
          y: String(label.y),
          text: toLocalizedDraft(label.text),
        })),
      };
    case "bar-chart":
      return {
        ...withCaption,
        bars: spec.bars.map((bar) => ({
          label: toLocalizedDraft(bar.label),
          value: String(bar.value),
        })),
        barMax: text(spec.max),
        unit: toLocalizedDraft(spec.unit),
      };
  }
}

export function draftFromExplainer(
  explainer: Explainer | null | undefined,
): CardDraft[] {
  if (!explainer) return [];
  return explainer.cards.map((card) => ({
    id: card.id,
    layout: card.layout,
    visual: card.diagram ? "diagram" : card.image ? "image" : "none",
    title: toLocalizedDraft(card.title),
    body: toLocalizedDraft(card.body),
    keyTerm: toLocalizedDraft(card.keyTerm),
    imageUrl: card.image?.url ?? "",
    imageAlt: toLocalizedDraft(card.image?.alt),
    listImages: card.listImages,
    emoji: card.emoji,
    narrationUrl: {
      en: card.narration?.en?.audio.url ?? "",
      bn: card.narration?.bn?.audio.url ?? "",
    },
    narrationTimings: Object.fromEntries(
      LOCALES.flatMap((locale) => {
        const timings = card.narration?.[locale]?.timings;
        return timings ? [[locale, timings]] : [];
      }),
    ),
    diagram: draftFromDiagram(card.diagram),
  }));
}
