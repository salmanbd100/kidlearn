import type { LocalizedText, WeeklyReportMetrics } from "@kidlearn/types";
import { z } from "zod";
import { logger } from "../../config/logger.js";
import {
  buildParentNoteUserPrompt,
  NAME_PLACEHOLDER,
  PARENT_NOTE_MAX_CHARACTERS,
  PARENT_NOTE_MAX_SENTENCES,
  PARENT_NOTE_PROMPT_VERSION,
  PARENT_NOTE_SYSTEM_PROMPT,
  type ParentNoteOutput,
  ParentNoteOutputSchema,
} from "../admin/ai/prompts/parent-note.js";
import { markCallsSchemaInvalid } from "../admin/ai/providers/record-call.js";
import {
  newCallScope,
  type Router,
  router,
} from "../admin/ai/providers/router.js";

export interface SubjectAccuracy {
  /** The subject's display name in both locales — curriculum text, not anything about the child. */
  subject: LocalizedText;
  /** First-attempt percent right, 0–100. */
  accuracy: number;
  questions: number;
}

/**
 * Everything the model sees, and nothing else (spec 49 D1, NFR-SAFE-08): aggregate figures and curriculum names. No
 * name, age, class, id, date or free text — one builder is the one place that can add a field, and the privacy test
 * pins its keys.
 */
export interface ParentNoteInput {
  activeDays: number;
  learningMinutes: number;
  lessonsCompleted: number;
  storiesCompleted: number;
  subjectAccuracy: SubjectAccuracy[];
  badges: string[];
  streakDays: number;
  keyTermCount: number;
}

export const PARENT_NOTE_INPUT_KEYS = [
  "activeDays",
  "learningMinutes",
  "lessonsCompleted",
  "storiesCompleted",
  "subjectAccuracy",
  "badges",
  "streakDays",
  "keyTermCount",
] as const satisfies readonly (keyof ParentNoteInput)[];

export function buildParentNoteInput(
  metrics: WeeklyReportMetrics,
  subjects: readonly SubjectAccuracy[],
  streakDays: number,
): ParentNoteInput {
  return {
    activeDays: metrics.activeDays,
    learningMinutes: metrics.learningMinutes,
    lessonsCompleted: metrics.lessonsCompleted,
    storiesCompleted: metrics.storiesCompleted,
    subjectAccuracy: subjects.map(({ subject, accuracy, questions }) => ({
      subject: { en: subject.en, bn: subject.bn },
      accuracy,
      questions,
    })),
    badges: metrics.badgesEarned.map((badge) => badge.name),
    streakDays,
    keyTermCount: metrics.keyTerms.length,
  };
}

/** What `WeeklyReport.aiNote` stores: the note with its placeholder, never the name (D4). */
export const StoredAiNoteSchema = z
  .object({
    en: z.string().min(1),
    bn: z.string().min(1),
    provider: z.string(),
    model: z.string(),
    promptVersion: z.string(),
  })
  .strict();

export type StoredAiNote = z.infer<typeof StoredAiNoteSchema>;

// Strips rather than refuses an unknown key, the read-side stance of `versioning.ts`.
const StoredAiNoteReadSchema = StoredAiNoteSchema.strip();

export function readStoredAiNote(json: unknown): StoredAiNote | undefined {
  if (json === null || json === undefined) return undefined;
  const parsed = StoredAiNoteReadSchema.safeParse(json);
  return parsed.success ? parsed.data : undefined;
}

// Medical, diagnostic, comparative and outcome-promising language (D3). Short on purpose: the prompt asks for none of
// this, and the list catches the slips a parent would be hurt by, not every unkind sentence.
const DENIED_EN = [
  "adhd",
  "autis",
  "dyslexi",
  "disorder",
  "diagnos",
  "disab",
  "delay",
  "therap",
  "doctor",
  "medic",
  "iq",
  "gifted",
  "genius",
  "slow learner",
  "behind",
  "other children",
  "other kids",
  "classmates",
  "peers",
  "average",
  "than most",
  "better than",
  "worse than",
  "lazy",
  "fail",
  "guarantee",
];

// Regex sources, matched anywhere in the text because Bangla joins words ("বুদ্ধিপ্রতিবন্ধী").
const DENIED_BN = [
  // Not after a hasant: "প্রোগ্রাম" (programme) spells "রোগ" (disease) inside a conjunct.
  "(?<!্)রোগ",
  "ব্যাধি",
  "ডিসঅর্ডার",
  "ডাক্তার",
  "চিকিৎস",
  "থেরাপি",
  "ওষুধ",
  "ঔষধ",
  "প্রতিবন্ধ",
  "অটিজম",
  "অটিস্টিক",
  "এডিএইচডি",
  "ডিসলেক্সি",
  "বিলম্ব",
  "প্রতিভাবান",
  "জিনিয়াস",
  "অন্য শিশু",
  "অন্যান্য শিশু",
  "অন্য বাচ্চা",
  "অন্যান্য বাচ্চা",
  "অন্যদের চেয়ে",
  "অন্যদের থেকে",
  "অন্যদের তুলনায়",
  "সবার চেয়ে",
  "সহপাঠী",
  // "Average", but not "গড়ে" as in "অভ্যাস গড়ে তুলছে" (building a habit).
  "(?<![\\p{L}\\p{M}])গড়(?:ের|\\s)",
  "পিছিয়ে",
  "অলস",
  "ব্যর্থ",
  "গ্যারান্টি",
];

// "য়" and "ড়" each have a one-character and a two-character spelling that look the same; a model may write either.
const DENIED_BN_PATTERN = new RegExp(DENIED_BN.join("|").normalize("NFC"), "u");

const DENIED_EN_PATTERN = new RegExp(`\\b(${DENIED_EN.join("|")})`, "i");

const URL_PATTERN =
  /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|org|net|io|bd|app|dev|co)\b/i;

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

function toAsciiDigits(text: string): string {
  return text.replace(/[০-৯]/g, (digit) =>
    String(BANGLA_DIGITS.indexOf(digit)),
  );
}

function numbersIn(text: string): string[] {
  return toAsciiDigits(text).match(/\d+/g) ?? [];
}

function sentenceCount(text: string): number {
  return text.split(/[.!?।]+/u).filter((sentence) => sentence.trim() !== "")
    .length;
}

export type NoteRejection =
  | "placeholder"
  | "length"
  | "sentences"
  | "url"
  | "unknown_number"
  | "denied_word";

/** The mechanical checks beyond the schema (D3); `undefined` when the note passes. */
export function checkParentNote(
  note: ParentNoteOutput,
  input: ParentNoteInput,
): { locale: "en" | "bn"; reason: NoteRejection } | undefined {
  const allowedNumbers = new Set(numbersIn(JSON.stringify(input)));

  for (const locale of ["en", "bn"] as const) {
    const text = note[locale];
    if (text.split(NAME_PLACEHOLDER).length !== 2) {
      return { locale, reason: "placeholder" };
    }
    const withoutName = text.replace(NAME_PLACEHOLDER, "");
    // A second, differently-spelled placeholder would reach the parent as raw braces.
    if (/[{}]/.test(withoutName)) return { locale, reason: "placeholder" };
    if (text.length > PARENT_NOTE_MAX_CHARACTERS) {
      return { locale, reason: "length" };
    }
    const sentences = sentenceCount(withoutName);
    if (sentences < 1 || sentences > PARENT_NOTE_MAX_SENTENCES) {
      return { locale, reason: "sentences" };
    }
    if (URL_PATTERN.test(withoutName)) return { locale, reason: "url" };
    if (numbersIn(withoutName).some((number) => !allowedNumbers.has(number))) {
      return { locale, reason: "unknown_number" };
    }
    const isDenied =
      locale === "en"
        ? DENIED_EN_PATTERN.test(withoutName)
        : DENIED_BN_PATTERN.test(withoutName.normalize("NFC")) ||
          DENIED_EN_PATTERN.test(withoutName);
    if (isDenied) return { locale, reason: "denied_word" };
  }

  return undefined;
}

/**
 * Asks the `parentNote` route for a note, or answers `undefined` and the caller keeps the rule-based one. No retry with
 * feedback: the fallback is cheaper than a second call. Takes no name, so none can reach a prompt; see `fillName`.
 */
export interface WriteParentNoteDeps {
  textRouter?: Pick<Router, "text">;
  markInvalid?: (callIds: readonly string[]) => Promise<void>;
}

export async function writeParentNote(
  input: ParentNoteInput,
  {
    textRouter = router,
    markInvalid = markCallsSchemaInvalid,
  }: WriteParentNoteDeps = {},
): Promise<StoredAiNote | undefined> {
  // No jobId: the parent note belongs to no generation job, and the ledger's column is nullable for it.
  const scope = newCallScope();
  const fallBack = (reason: string): undefined => {
    logger.info({ reason }, "AI parent note not used; rule-based note kept");
    return undefined;
  };

  let generated: Awaited<ReturnType<Router["text"]>>;
  try {
    generated = await textRouter.text(
      "parentNote",
      {
        system: PARENT_NOTE_SYSTEM_PROMPT,
        user: buildParentNoteUserPrompt(input),
        schema: ParentNoteOutputSchema,
      },
      { scope, promptVersion: PARENT_NOTE_PROMPT_VERSION },
    );
  } catch (error) {
    return fallBack(
      error instanceof Error ? `${error.name}: ${error.message}` : "unknown",
    );
  }

  if (generated.stopReason === "refusal") return fallBack("refusal");
  if (generated.stopReason === "max_tokens") return fallBack("max_tokens");

  const answer = scope.answers.at(-1);
  // A note we throw away was a bad answer: the ledger counts it as one, so the usage card's failure rate sees it.
  const markAnswerInvalid = () =>
    markInvalid(answer?.callId === undefined ? [] : [answer.callId]);

  const parsed = ParentNoteOutputSchema.safeParse(generated.raw);
  if (!parsed.success) {
    await markAnswerInvalid();
    return fallBack("schema_invalid");
  }

  const rejection = checkParentNote(parsed.data, input);
  if (rejection !== undefined) {
    await markAnswerInvalid();
    return fallBack(`${rejection.reason} (${rejection.locale})`);
  }

  return {
    en: parsed.data.en.trim(),
    bn: parsed.data.bn.trim(),
    provider: answer?.provider ?? "unknown",
    model: answer?.model ?? "unknown",
    promptVersion: PARENT_NOTE_PROMPT_VERSION,
  };
}

/**
 * The one place the child's name meets the note, at read time from the child row: a renamed child's old notes follow
 * the new name, and no name is stored in AI output. `undefined` (render the rule-based note) unless each locale holds
 * the placeholder exactly once — which a stored note always does, since `checkParentNote` refused any other.
 */
export function fillName(
  note: Pick<StoredAiNote, "en" | "bn">,
  firstName: string,
): { en: string; bn: string } | undefined {
  const fill = (text: string) =>
    text.split(NAME_PLACEHOLDER).length === 2
      ? text.replace(NAME_PLACEHOLDER, () => firstName)
      : undefined;
  const en = fill(note.en);
  const bn = fill(note.bn);
  return en === undefined || bn === undefined ? undefined : { en, bn };
}
