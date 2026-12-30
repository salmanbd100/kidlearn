import type {
  ActivityDefinition,
  ActivityType,
  Locale,
  PuzzleSlot,
} from "@kidlearn/types";
import { LOCALES } from "@kidlearn/types";

export type LocalizedDraft = Record<Locale, string>;

export interface ItemDraft {
  id: string;
  label: LocalizedDraft;
  imageUrl: string;
  /** Alt text per locale; carried so an edit never silently undescribes a picture. */
  imageAlt: LocalizedDraft;
  audio: LocalizedDraft;
}

export interface ActivityDraft {
  type: ActivityType;
  /** What to do, in both locales; the instruction a child reads when there is no audio (NFR-A11Y-01). */
  instruction: LocalizedDraft;
  /** Per-locale instruction audio URLs: both or neither. Optional when `instruction` is written (spec 43). */
  instructionAudio: LocalizedDraft;
  items: ItemDraft[];
  /** `drag_drop` targets / `match` right-hand set. */
  targets: ItemDraft[];
  /** Item position → target position, not ids: an id can be mid-edit and briefly equal another. `drag_drop` maps every item; `match` pairs them. */
  mapping: Record<number, number>;
  glyph: string;
  pathData: string;
  guideDots: Array<{ x: number; y: number }>;
  /** Subpath traced first, comma-separated; empty for a single-stroke glyph. */
  strokeOrder: string;
  /** How far a finger may stray and still count, in the 0–100 glyph space. Empty = the renderer's default. */
  tolerance: string;
  imageUrl: string;
  imageAlt: LocalizedDraft;
  rows: number;
  cols: number;
}

const emptyLocalized = (): LocalizedDraft => ({ en: "", bn: "" });

export function emptyItem(index: number, prefix: string): ItemDraft {
  return {
    id: `${prefix}-${index + 1}`,
    label: emptyLocalized(),
    imageUrl: "",
    imageAlt: emptyLocalized(),
    audio: emptyLocalized(),
  };
}

export const MINIMUM_ITEMS = 2;
export const MAXIMUM_ITEMS = 6;

export function emptyActivityDraft(type: ActivityType): ActivityDraft {
  return {
    type,
    instruction: emptyLocalized(),
    instructionAudio: emptyLocalized(),
    items: [emptyItem(0, "item"), emptyItem(1, "item")],
    targets: [emptyItem(0, "target"), emptyItem(1, "target")],
    mapping: {},
    glyph: "",
    pathData: "",
    strokeOrder: "",
    tolerance: "",
    // Two is the schema's floor: one waypoint has no direction.
    guideDots: [
      { x: 20, y: 20 },
      { x: 80, y: 80 },
    ],
    imageUrl: "",
    imageAlt: emptyLocalized(),
    rows: 2,
    cols: 2,
  };
}

function localizedAudio(urls: LocalizedDraft) {
  if (LOCALES.every((locale) => urls[locale] === "")) return undefined;
  return Object.fromEntries(
    LOCALES.filter((locale) => urls[locale] !== "").map((locale) => [
      locale,
      { kind: "audio", url: urls[locale] },
    ]),
  );
}

/** Emits only filled locales, so a half-typed label reports a missing locale rather than vanishing. */
function localizedText(text: LocalizedDraft) {
  return Object.fromEntries(
    LOCALES.filter((locale) => text[locale] !== "").map((locale) => [
      locale,
      text[locale],
    ]),
  );
}

function numberList(value: string): Array<number | string> | undefined {
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
  if (parts.length === 0) return undefined;
  return parts.map((part) =>
    Number.isFinite(Number(part)) ? Number(part) : part,
  );
}

function compileItem(item: ItemDraft) {
  const hasImage = item.imageUrl !== "";
  const alt = localizedText(item.imageAlt);
  const audio = localizedAudio(item.audio);
  return {
    id: item.id,
    label: localizedText(item.label),
    ...(audio === undefined ? {} : { audio }),
    // An item, a drop zone and either side of a match may each go without a picture: Class 3+ sorts words (spec 43 D5).
    ...(hasImage
      ? {
          image: {
            kind: "image",
            url: item.imageUrl,
            ...(Object.keys(alt).length > 0 ? { alt } : {}),
          },
        }
      : {}),
  };
}

export function puzzleSlots(rows: number, cols: number): PuzzleSlot[] {
  return Array.from({ length: rows * cols }, (_unused, index) => ({
    index,
    row: Math.floor(index / cols),
    col: index % cols,
  }));
}

export function compileActivity(draft: ActivityDraft): unknown {
  const audio = localizedAudio(draft.instructionAudio);
  const instruction = localizedText(draft.instruction);
  const shared = {
    schemaVersion: 1,
    type: draft.type,
    ...(Object.keys(instruction).length === 0 ? {} : { instruction }),
    ...(audio === undefined ? {} : { instructionAudio: audio }),
  };

  if (draft.type === "trace") {
    const strokeOrder = numberList(draft.strokeOrder);
    const tolerance = draft.tolerance.trim();
    return {
      ...shared,
      glyph: draft.glyph,
      pathData: draft.pathData,
      guideDots: draft.guideDots,
      ...(strokeOrder === undefined ? {} : { strokeOrder }),
      ...(tolerance === "" ? {} : { tolerance: Number(tolerance) }),
    };
  }

  if (draft.type === "puzzle") {
    const alt = localizedText(draft.imageAlt);
    return {
      ...shared,
      image: {
        kind: "image",
        url: draft.imageUrl,
        ...(Object.keys(alt).length > 0 ? { alt } : {}),
      },
      grid: { rows: draft.rows, cols: draft.cols },
      slots: puzzleSlots(draft.rows, draft.cols),
    };
  }

  if (draft.type === "match") {
    return {
      ...shared,
      leftSet: draft.items.map(compileItem),
      rightSet: draft.targets.map(compileItem),
      pairs: mappedIds(draft).map(([leftId, rightId]) => ({ leftId, rightId })),
    };
  }

  return {
    ...shared,
    items: draft.items.map(compileItem),
    // `DropTargetSchema` has no audio; a draft switched over from `match` may still hold some.
    targets: draft.targets.map((target) =>
      compileItem({ ...target, audio: emptyLocalized() }),
    ),
    correctMappings: mappedIds(draft).map(([itemId, targetId]) => ({
      itemId,
      targetId,
    })),
  };
}

function mappedIds(draft: ActivityDraft): Array<[string, string]> {
  return draft.items.flatMap((item, index): Array<[string, string]> => {
    const target = draft.targets[draft.mapping[index]];
    return target === undefined ? [] : [[item.id, target.id]];
  });
}

/** Every path the form renders an input for — see `toIssueMap`'s `knownPaths`. */
export function knownActivityPaths(draft: ActivityDraft): string[] {
  const setPaths = (field: string, items: ItemDraft[]) =>
    items.flatMap((_item, index) => [
      `${field}.${index}`,
      `${field}.${index}.id`,
      `${field}.${index}.image`,
      `${field}.${index}.image.url`,
      `${field}.${index}.label`,
      ...LOCALES.map((locale) => `${field}.${index}.label.${locale}`),
      `${field}.${index}.image.alt`,
      ...LOCALES.map((locale) => `${field}.${index}.image.alt.${locale}`),
      `${field}.${index}.audio`,
      ...LOCALES.flatMap((locale) => [
        `${field}.${index}.audio.${locale}`,
        `${field}.${index}.audio.${locale}.url`,
      ]),
    ]);

  const base = [
    "type",
    "schemaVersion",
    "instruction",
    ...LOCALES.map((locale) => `instruction.${locale}`),
    "instructionAudio",
    ...LOCALES.flatMap((locale) => [
      `instructionAudio.${locale}`,
      `instructionAudio.${locale}.url`,
    ]),
  ];

  if (draft.type === "trace") {
    return [
      ...base,
      "glyph",
      "pathData",
      "guideDots",
      "strokeOrder",
      "tolerance",
    ];
  }
  if (draft.type === "puzzle") {
    return [
      ...base,
      "image",
      "image.url",
      "image.alt",
      ...LOCALES.map((locale) => `image.alt.${locale}`),
      "grid",
      "grid.rows",
      "grid.cols",
    ];
  }
  if (draft.type === "match") {
    return [
      ...base,
      ...setPaths("leftSet", draft.items),
      ...setPaths("rightSet", draft.targets),
    ];
  }
  return [
    ...base,
    ...setPaths("items", draft.items),
    ...setPaths("targets", draft.targets),
  ];
}

export function draftFromActivity(
  definition: ActivityDefinition,
): ActivityDraft {
  const base: ActivityDraft = {
    ...emptyActivityDraft(definition.type),
    instruction: {
      en: definition.instruction?.en ?? "",
      bn: definition.instruction?.bn ?? "",
    },
    instructionAudio: {
      en: definition.instructionAudio?.en.url ?? "",
      bn: definition.instructionAudio?.bn.url ?? "",
    },
  };

  if (definition.type === "trace") {
    return {
      ...base,
      glyph: definition.glyph,
      pathData: definition.pathData,
      guideDots: definition.guideDots.map((dot) => ({ x: dot.x, y: dot.y })),
      strokeOrder: definition.strokeOrder?.join(", ") ?? "",
      tolerance:
        definition.tolerance === undefined ? "" : String(definition.tolerance),
    };
  }

  if (definition.type === "puzzle") {
    return {
      ...base,
      imageUrl: definition.image.url,
      imageAlt: {
        en: definition.image.alt?.en ?? "",
        bn: definition.image.alt?.bn ?? "",
      },
      rows: definition.grid.rows,
      cols: definition.grid.cols,
    };
  }

  if (definition.type === "match") {
    return {
      ...base,
      items: definition.leftSet.map(toItemDraft),
      targets: definition.rightSet.map(toItemDraft),
      mapping: mappingFrom(
        definition.leftSet,
        definition.rightSet,
        definition.pairs.map((pair) => [pair.leftId, pair.rightId]),
      ),
    };
  }

  return {
    ...base,
    items: definition.items.map(toItemDraft),
    targets: definition.targets.map(toItemDraft),
    mapping: mappingFrom(
      definition.items,
      definition.targets,
      definition.correctMappings.map((one) => [one.itemId, one.targetId]),
    ),
  };
}

function mappingFrom(
  items: readonly { id: string }[],
  targets: readonly { id: string }[],
  pairs: ReadonlyArray<readonly [itemId: string, targetId: string]>,
): Record<number, number> {
  return Object.fromEntries(
    pairs.map(([itemId, targetId]) => [
      items.findIndex(({ id }) => id === itemId),
      targets.findIndex(({ id }) => id === targetId),
    ]),
  );
}

function toItemDraft(item: {
  id: string;
  label: { en: string; bn: string };
  image?: { url: string; alt?: { en: string; bn: string } };
  audio?: { en: { url: string }; bn: { url: string } };
}): ItemDraft {
  return {
    id: item.id,
    label: { en: item.label.en, bn: item.label.bn },
    imageUrl: item.image?.url ?? "",
    imageAlt: {
      en: item.image?.alt?.en ?? "",
      bn: item.image?.alt?.bn ?? "",
    },
    audio: {
      en: item.audio?.en.url ?? "",
      bn: item.audio?.bn.url ?? "",
    },
  };
}
