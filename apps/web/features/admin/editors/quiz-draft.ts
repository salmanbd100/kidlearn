import type {
  Locale,
  QuizDifficulty,
  QuizQuestionDefinition,
  QuizQuestionType,
} from "@kidlearn/types";
import {
  DEFAULT_QUIZ_DIFFICULTY,
  LOCALES,
  QUIZ_HINTS_MAX,
} from "@kidlearn/types";

export type LocalizedDraft = Record<Locale, string>;

export interface OptionDraft {
  id: string;
  text: LocalizedDraft;
  imageUrl: string;
  imageAlt: LocalizedDraft;
  audio: LocalizedDraft;
}

export interface QuestionDraft {
  format: QuizQuestionType;
  prompt: LocalizedDraft;
  promptAudio: LocalizedDraft;
  /** `undefined` for a stored question that carries none, so opening and saving it does not write a tag nobody chose. */
  difficulty: QuizDifficulty | undefined;
  /** Always `QUIZ_HINTS_MAX` entries; blank ones are left out on compile. */
  hints: LocalizedDraft[];
  /** `drag_answer` only — carries exactly one `{blank}` token per locale. */
  sentence: LocalizedDraft;
  options: OptionDraft[];
  correctOptionId: string;
  leftColumn: OptionDraft[];
  rightColumn: OptionDraft[];
  /** Left option id → right option id. One entry per left option, or empty. */
  pairing: Record<string, string>;
}

const emptyLocalized = (): LocalizedDraft => ({ en: "", bn: "" });

export function emptyOption(index: number): OptionDraft {
  return {
    id: `option-${index + 1}`,
    text: emptyLocalized(),
    imageUrl: "",
    imageAlt: emptyLocalized(),
    audio: emptyLocalized(),
  };
}

export function nextOption(
  options: OptionDraft[],
  offset: number,
): OptionDraft {
  const taken = new Set(options.map((option) => option.id));
  let index = offset + options.length;
  while (taken.has(`option-${index + 1}`)) index += 1;
  return emptyOption(index);
}

/** How many options each format needs before it can possibly validate. */
export const MINIMUM_OPTIONS: Record<QuizQuestionType, number> = {
  mcq: 3,
  picture_select: 3,
  drag_answer: 2,
  match_pair: 2,
};

export const MAXIMUM_OPTIONS: Record<QuizQuestionType, number> = {
  mcq: 4,
  picture_select: 4,
  drag_answer: 4,
  match_pair: 6,
};

function hintDrafts(stored: readonly LocalizedDraft[]): LocalizedDraft[] {
  return Array.from({ length: QUIZ_HINTS_MAX }, (_unused, index) => ({
    en: stored[index]?.en ?? "",
    bn: stored[index]?.bn ?? "",
  }));
}

/** Only trailing blanks go: a blank first hint before a written second one must report on its own fields. */
function compileHints(hints: readonly LocalizedDraft[]) {
  const isWritten = (hint: LocalizedDraft) =>
    LOCALES.some((locale) => hint[locale] !== "");
  const written = hints.slice(0, hints.findLastIndex(isWritten) + 1);
  return written.length === 0 ? undefined : written.map(omitEmpty);
}

export function emptyQuestionDraft(format: QuizQuestionType): QuestionDraft {
  const count = MINIMUM_OPTIONS[format];
  return {
    format,
    prompt: emptyLocalized(),
    promptAudio: emptyLocalized(),
    difficulty: DEFAULT_QUIZ_DIFFICULTY,
    hints: hintDrafts([]),
    sentence: emptyLocalized(),
    options: Array.from({ length: count }, (_unused, index) =>
      emptyOption(index),
    ),
    correctOptionId: "",
    leftColumn: Array.from({ length: count }, (_unused, index) =>
      emptyOption(index),
    ),
    rightColumn: Array.from({ length: count }, (_unused, index) =>
      emptyOption(index + count),
    ),
    pairing: {},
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

function localizedText(text: LocalizedDraft) {
  if (LOCALES.every((locale) => text[locale] === "")) return undefined;
  return omitEmpty({ en: text.en, bn: text.bn });
}

/** Drops keys whose value is the empty string, so Zod reports them as missing. */
function omitEmpty(pair: LocalizedDraft): Partial<LocalizedDraft> {
  return Object.fromEntries(
    LOCALES.filter((locale) => pair[locale] !== "").map((locale) => [
      locale,
      pair[locale],
    ]),
  );
}

function compileOption(option: OptionDraft, isImageRequired: boolean) {
  const alt = localizedText(option.imageAlt);
  const image =
    option.imageUrl === ""
      ? undefined
      : { kind: "image", url: option.imageUrl, ...(alt ? { alt } : {}) };
  return {
    id: option.id,
    ...(localizedText(option.text) === undefined
      ? {}
      : { text: localizedText(option.text) }),
    // `picture_select` requires the image: emit the key even when empty so the message lands on a field.
    ...(image === undefined
      ? isImageRequired
        ? { image: { kind: "image", url: "" } }
        : {}
      : { image }),
    ...(localizedAudio(option.audio) === undefined
      ? {}
      : { audio: localizedAudio(option.audio) }),
  };
}

export function compileQuestion(draft: QuestionDraft): unknown {
  const hints = compileHints(draft.hints);
  const shared = {
    schemaVersion: 1,
    type: draft.format,
    ...(localizedText(draft.prompt) === undefined
      ? {}
      : { prompt: localizedText(draft.prompt) }),
    ...(localizedAudio(draft.promptAudio) === undefined
      ? {}
      : { promptAudio: localizedAudio(draft.promptAudio) }),
    ...(draft.difficulty === undefined ? {} : { difficulty: draft.difficulty }),
    ...(hints === undefined ? {} : { hints }),
  };

  if (draft.format === "match_pair") {
    return {
      ...shared,
      leftColumn: draft.leftColumn.map((option) =>
        compileOption(option, false),
      ),
      rightColumn: draft.rightColumn.map((option) =>
        compileOption(option, false),
      ),
      correctPairs: draft.leftColumn
        .filter((option) => draft.pairing[option.id] !== undefined)
        .map((option) => ({
          leftId: option.id,
          rightId: draft.pairing[option.id],
        })),
    };
  }

  return {
    ...shared,
    options: draft.options.map((option) =>
      compileOption(option, draft.format === "picture_select"),
    ),
    correctOptionId: draft.correctOptionId,
    ...(draft.format === "drag_answer"
      ? {
          ...(localizedText(draft.sentence) === undefined
            ? {}
            : { sentence: localizedText(draft.sentence) }),
        }
      : {}),
  };
}

/** Every path the form renders an input for, so `toIssueMap` can place messages. */
export function knownQuestionPaths(draft: QuestionDraft): string[] {
  const optionPaths = (field: string, options: OptionDraft[]) =>
    options.flatMap((_option, index) => [
      `${field}.${index}`,
      `${field}.${index}.id`,
      `${field}.${index}.image`,
      `${field}.${index}.image.url`,
      ...LOCALES.map((locale) => `${field}.${index}.text.${locale}`),
      `${field}.${index}.text`,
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
    "prompt",
    ...LOCALES.map((locale) => `prompt.${locale}`),
    "promptAudio",
    ...LOCALES.flatMap((locale) => [
      `promptAudio.${locale}`,
      `promptAudio.${locale}.url`,
    ]),
    "difficulty",
    "hints",
    ...draft.hints.flatMap((_hint, index) => [
      `hints.${index}`,
      ...LOCALES.map((locale) => `hints.${index}.${locale}`),
    ]),
  ];

  if (draft.format === "match_pair") {
    return [
      ...base,
      ...optionPaths("leftColumn", draft.leftColumn),
      ...optionPaths("rightColumn", draft.rightColumn),
    ];
  }

  return [
    ...base,
    ...optionPaths("options", draft.options),
    "correctOptionId",
    ...(draft.format === "drag_answer"
      ? ["sentence", ...LOCALES.map((locale) => `sentence.${locale}`)]
      : []),
  ];
}

export function draftFromDefinition(
  definition: QuizQuestionDefinition,
): QuestionDraft {
  const base: QuestionDraft = {
    ...emptyQuestionDraft(definition.type),
    prompt: { en: definition.prompt.en, bn: definition.prompt.bn },
    promptAudio: {
      en: definition.promptAudio?.en.url ?? "",
      bn: definition.promptAudio?.bn.url ?? "",
    },
    difficulty: definition.difficulty,
    hints: hintDrafts(definition.hints ?? []),
  };

  if (definition.type === "match_pair") {
    return {
      ...base,
      leftColumn: definition.leftColumn.map(toOptionDraft),
      rightColumn: definition.rightColumn.map(toOptionDraft),
      pairing: Object.fromEntries(
        definition.correctPairs.map((pair) => [pair.leftId, pair.rightId]),
      ),
    };
  }

  return {
    ...base,
    options: definition.options.map(toOptionDraft),
    correctOptionId: definition.correctOptionId,
    ...(definition.type === "drag_answer"
      ? {
          sentence: {
            en: definition.sentence.en,
            bn: definition.sentence.bn,
          },
        }
      : {}),
  };
}

function toOptionDraft(option: {
  id: string;
  text?: { en: string; bn: string };
  image?: { url: string; alt?: { en: string; bn: string } };
  audio?: { en: { url: string }; bn: { url: string } };
}): OptionDraft {
  return {
    id: option.id,
    text: { en: option.text?.en ?? "", bn: option.text?.bn ?? "" },
    imageUrl: option.image?.url ?? "",
    imageAlt: {
      en: option.image?.alt?.en ?? "",
      bn: option.image?.alt?.bn ?? "",
    },
    audio: {
      en: option.audio?.en.url ?? "",
      bn: option.audio?.bn.url ?? "",
    },
  };
}
