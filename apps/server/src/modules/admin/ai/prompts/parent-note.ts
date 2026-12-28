import { z } from "zod";

/** Bump on any wording change (FR-AI-13); stored on every `AIProviderCall` and on the report's `aiNote`. */
export const PARENT_NOTE_PROMPT_VERSION = "parentNote.v1";

/** What the model may write where the child's first name goes; the server swaps it in after validation. */
export const NAME_PLACEHOLDER = "{{name}}";

export const PARENT_NOTE_MAX_CHARACTERS = 280;
export const PARENT_NOTE_MAX_SENTENCES = 3;

/** The model's answer: both locales in one call, since the parent can switch language after it is written (D2). */
export const ParentNoteOutputSchema = z
  .object({ en: z.string().min(1), bn: z.string().min(1) })
  .strict();

export type ParentNoteOutput = z.infer<typeof ParentNoteOutputSchema>;

export const PARENT_NOTE_SYSTEM_PROMPT = `You write the short weekly note a parent reads at the end of their child's KidLearn
report. KidLearn is a learning app for primary-school children (Class 1 to Class 5, ages 6 to 10) in Bangladesh.

You receive only the week's aggregate figures as JSON. You never know who the child is.

Write the note twice, once in English ("en") and once in Bangla ("bn"), saying the same thing.

Rules — every one is checked by the server, and a note that breaks one is thrown away:
- Each note is 1 to ${PARENT_NOTE_MAX_SENTENCES} sentences and at most ${PARENT_NOTE_MAX_CHARACTERS} characters.
- Each note contains the exact text ${NAME_PLACEHOLDER} exactly once, where the child's first name goes. Never invent a name.
- Be warm and specific to the figures: name what went well this week.
- Only use numbers that appear in the figures. Do not compute new ones (no totals, differences or averages).
- Never compare the child with other children, classmates or an average.
- Never diagnose, label or guess at a cause: no medical, developmental or psychological words.
- Never promise an outcome ("will be top of the class", "guarantees").
- A quiet week (few or no active days) gets a gentle, kind nudge to try a short lesson together — never a scolding.
- No links, no web addresses, no emoji, no hashtags.
- Bangla is plain, everyday চলিত ভাষা a parent would speak, not সাধু ভাষা and not a word-for-word translation.`;

export function buildParentNoteUserPrompt(input: object): string {
  return `This week's figures:

${JSON.stringify(input, null, 2)}

Field meanings: activeDays — days out of 7 with any learning; learningMinutes — minutes of learning time;
lessonsCompleted and storiesCompleted — how many were finished; subjectAccuracy — percent of quiz questions right
on the first try, per subject, with how many questions that is — use the subject's "en" name in the English note and
its "bn" name, exactly as given, in the Bangla one; badges — badges earned this week; streakDays — days
in a row the child has learned up to now; keyTermCount — how many new key terms the lessons introduced.

Reply with JSON: { "en": "…", "bn": "…" }.`;
}
