/** Cross-field refinement helpers shared by the activity and quiz schemas. */
import { z } from "zod";

/** The minimum shape these helpers need — deliberately structural, not tied to a schema. */
type Identified = { id: string };

/** An option that must carry at least something renderable. */
type Renderable = { id: string; text?: unknown; image?: unknown };

type Pair = { leftId: string; rightId: string };

function addIssue(
  ctx: z.RefinementCtx,
  path: (string | number)[],
  message: string,
): void {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
}

/** Flags any id appearing more than once in a list. */
export function addDuplicateIdIssues(
  ctx: z.RefinementCtx,
  items: readonly Identified[],
  field: string,
): void {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      addIssue(ctx, [field, index, "id"], `duplicate id "${item.id}"`);
    }
    seen.add(item.id);
  });
}

/** Validates a two-column pairing: ids exist, no id is on both sides, none is used twice per side, every left entry has a correct target. */
export function addPairingIssues(
  ctx: z.RefinementCtx,
  left: readonly Identified[],
  right: readonly Identified[],
  pairs: readonly Pair[],
  field: string,
): void {
  const leftIds = new Set(left.map((item) => item.id));
  const rightIds = new Set(right.map((item) => item.id));
  const usedLeft = new Set<string>();

  // The board tells its cards apart by id alone, so a shared one selects and locks both.
  for (const id of leftIds) {
    if (rightIds.has(id)) {
      addIssue(ctx, [field], `id "${id}" is used in both columns`);
    }
  }
  const usedRight = new Set<string>();

  pairs.forEach((pair, index) => {
    if (!leftIds.has(pair.leftId)) {
      addIssue(
        ctx,
        [field, index, "leftId"],
        `unknown left id "${pair.leftId}"`,
      );
    } else if (usedLeft.has(pair.leftId)) {
      addIssue(
        ctx,
        [field, index, "leftId"],
        `left id "${pair.leftId}" is used more than once`,
      );
    }
    usedLeft.add(pair.leftId);

    if (!rightIds.has(pair.rightId)) {
      addIssue(
        ctx,
        [field, index, "rightId"],
        `unknown right id "${pair.rightId}"`,
      );
    } else if (usedRight.has(pair.rightId)) {
      addIssue(
        ctx,
        [field, index, "rightId"],
        `right id "${pair.rightId}" is used more than once`,
      );
    }
    usedRight.add(pair.rightId);
  });

  for (const leftId of leftIds) {
    if (!usedLeft.has(leftId)) {
      addIssue(
        ctx,
        [field],
        `"${leftId}" has no pair — every entry on the left must appear in exactly one pair`,
      );
    }
  }
}

/** Validates a single-answer option list: unique ids, the correct answer resolves, every option is perceivable: text or image. */
export function addAnswerOptionIssues(
  ctx: z.RefinementCtx,
  options: readonly Renderable[],
  correctOptionId: string,
): void {
  addDuplicateIdIssues(ctx, options, "options");

  if (!options.some((option) => option.id === correctOptionId)) {
    addIssue(ctx, ["correctOptionId"], "correctOptionId not found in options");
  }

  options.forEach((option, index) => {
    if (option.text === undefined && option.image === undefined) {
      addIssue(ctx, ["options", index], "each option needs text or image");
    }
  });
}

/** Every child-facing locale of a fill-in-the-blank sentence needs exactly one `{blank}` — zero leaves nothing to drop into, two is ambiguous. */
export function addSingleBlankTokenIssues(
  ctx: z.RefinementCtx,
  sentence: Record<string, string>,
  field: string,
): void {
  for (const [locale, text] of Object.entries(sentence)) {
    const blankCount = (text.match(/\{blank\}/g) ?? []).length;
    if (blankCount !== 1) {
      addIssue(
        ctx,
        [field, locale],
        `sentence must contain exactly one {blank} token, found ${blankCount}`,
      );
    }
  }
}

type LocalizedStrings = { en?: string; bn?: string };

const NUMERIC_ANSWER = /^\p{Nd}+(?:[.,]\p{Nd}+)*$/u;

function normaliseForMatch(text: string): string {
  return text.normalize("NFC").toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * True when any locale of `hint` contains any locale of `answer` as a whole word or phrase. Used by the
 * payload refinement, so the editor and `content:load` refuse the same hints. The boundary
 * counts combining marks as part of a word, so a Bangla answer is not matched inside a longer word.
 */
export function hintRevealsAnswer(
  hint: LocalizedStrings,
  answer: LocalizedStrings,
): boolean {
  const needles = [answer.en, answer.bn]
    .filter((text): text is string => text !== undefined)
    .map(normaliseForMatch)
    .filter((text) => text.length > 0);
  const haystacks = [hint.en, hint.bn]
    .filter((text): text is string => text !== undefined)
    .map(normaliseForMatch);

  return needles.some((needle) => {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Bangla writes a classifier straight onto a numeral (`৫টি`), so a number ends at the next non-digit.
    const boundary = NUMERIC_ANSWER.test(needle)
      ? "\\p{N}"
      : "\\p{L}\\p{M}\\p{N}";
    const pattern = new RegExp(
      `(?<![${boundary}])${escaped}(?![${boundary}])`,
      "u",
    );
    return haystacks.some((haystack) => pattern.test(haystack));
  });
}

/** A hint nudges toward the method; one that contains the answer's text gives the question away (FR-QUIZ-09). */
export function addHintRevealsAnswerIssues(
  ctx: z.RefinementCtx,
  hints: readonly LocalizedStrings[] | undefined,
  answers: readonly (LocalizedStrings | undefined)[],
): void {
  hints?.forEach((hint, index) => {
    if (
      answers.some(
        (answer) => answer !== undefined && hintRevealsAnswer(hint, answer),
      )
    ) {
      addIssue(ctx, ["hints", index], "a hint must not contain the answer");
    }
  });
}
