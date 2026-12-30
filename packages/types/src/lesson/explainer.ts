/**
 * The Explain step's payload (spec 44, FR-LSN-02) — source of truth for `Lesson.explainer` JSONB.
 * One language-neutral deck: text is `LocalizedText`, so structure, images and diagrams are shared
 * across locales and the schema itself enforces parity.
 */
import { z } from "zod";
import { NarrationTimingsSchema } from "../domain/narration.js";
import {
  AudioAssetRefSchema,
  ImageAssetRefSchema,
  LOCALES,
  LocalizedTextSchema,
  SCHEMA_VERSION,
} from "../primitives.js";
import { addDuplicateIdIssues } from "../refinements.js";
import {
  lenient,
  migratePayload,
  type PayloadMigrations,
} from "../versioning.js";
import { DiagramSpecSchema } from "./diagram.js";
import { PICTURE_LIST_MAX, readPictureList } from "./picture-list.js";

export const EXPLAINER_CARD_BOUNDS = { min: 3, max: 6 } as const;
export const EXPLAINER_BODY_MAX_WORDS = 60;
export const EXPLAINER_LAYOUTS = [
  "image-left",
  "image-top",
  "diagram",
  "example",
] as const;
export const ExplainerLayoutSchema = z.enum(EXPLAINER_LAYOUTS);
export type ExplainerLayout = z.infer<typeof ExplainerLayoutSchema>;

/** Counts the same way in every locale: runs of Unicode whitespace separate words. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/u).length;
}

const NarrationRefSchema = z
  .object({
    audio: AudioAssetRefSchema,
    /** Span offsets index into the card's `body` for the same locale. */
    timings: NarrationTimingsSchema.optional(),
  })
  .strict();
export type NarrationRef = z.infer<typeof NarrationRefSchema>;

const ExplainerCardBaseSchema = z
  .object({
    id: z.string().min(1),
    layout: ExplainerLayoutSchema,
    title: LocalizedTextSchema,
    body: LocalizedTextSchema,
    image: ImageAssetRefSchema.optional(),
    diagram: DiagramSpecSchema.optional(),
    /** For a body that lists things (`readPictureList`): a drawing for each one with no emoji, in the body's order. */
    listImages: z
      .array(ImageAssetRefSchema)
      .min(1)
      .max(PICTURE_LIST_MAX)
      .optional(),
    /** Per locale, so a card can be narrated in one language before the other is recorded. */
    narration: z
      .object({
        en: NarrationRefSchema.optional(),
        bn: NarrationRefSchema.optional(),
      })
      .strict()
      .optional(),
    keyTerm: LocalizedTextSchema.optional(),
  })
  .strict();

type ExplainerCardShape = z.infer<typeof ExplainerCardBaseSchema>;

function addCardIssues(card: ExplainerCardShape, ctx: z.RefinementCtx): void {
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });

  for (const locale of LOCALES) {
    // `LocalizedText` only refuses "", so a body or title of spaces would otherwise publish blank.
    if (card.title[locale].trim() === "") {
      issue(["title", locale], "title is blank");
    }
    const words = countWords(card.body[locale]);
    if (words === 0) issue(["body", locale], "body is blank");
    if (words > EXPLAINER_BODY_MAX_WORDS) {
      issue(
        ["body", locale],
        `body has ${words} words; a card holds at most ${EXPLAINER_BODY_MAX_WORDS}`,
      );
    }
  }

  // D5: every card is illustrated except a worked example, which is text-first.
  switch (card.layout) {
    case "image-left":
    case "image-top":
      if (!card.image)
        issue(["image"], `layout "${card.layout}" needs an image`);
      if (card.diagram)
        issue(["diagram"], `layout "${card.layout}" shows no diagram`);
      break;
    case "diagram":
      if (!card.diagram) issue(["diagram"], 'layout "diagram" needs a diagram');
      if (card.image) issue(["image"], 'layout "diagram" shows no image');
      break;
    case "example":
      if (card.image && card.diagram) {
        issue(["diagram"], "an example shows an image or a diagram, not both");
      }
      break;
  }

  if (card.listImages !== undefined) {
    const count = card.listImages.length;
    if (card.image || card.diagram) {
      issue(["listImages"], "a card with a list shows no other picture");
    }
    // On the body, which is what an author edits: the pictures follow its words.
    const bareIn = LOCALES.map((locale) => {
      const items = readPictureList(card.body[locale], true) ?? [];
      const bare = items.flatMap((item, index) =>
        item.emoji === undefined ? [index] : [],
      );
      if (bare.length !== count) {
        issue(
          ["body", locale],
          `the card has ${count} drawn picture(s), so the body must be a list with ${count} thing(s) that have no emoji; it has ${bare.length}`,
        );
      }
      return bare.join();
    });
    if (new Set(bareIn).size > 1) {
      issue(["listImages"], "both languages must list the things in one order");
    }
  }

  // Screen readers read it, and the illustrator works from it.
  if (card.image && !card.image.alt) {
    issue(["image", "alt"], "a card image needs alt text in both locales");
  }

  for (const locale of LOCALES) {
    const spans = card.narration?.[locale]?.timings?.spans ?? [];
    const length = card.body[locale].length;
    spans.forEach((span, index) => {
      if (span.end <= span.start || span.end > length) {
        issue(
          ["narration", locale, "timings", "spans", index],
          "span must lie within the body",
        );
      }
    });
  }
}

export const ExplainerCardSchema =
  ExplainerCardBaseSchema.superRefine(addCardIssues);
export type ExplainerCard = z.infer<typeof ExplainerCardBaseSchema>;

const ExplainerBaseSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    cards: z
      .array(ExplainerCardSchema)
      .min(EXPLAINER_CARD_BOUNDS.min)
      .max(EXPLAINER_CARD_BOUNDS.max),
  })
  .strict();

export const ExplainerSchema = ExplainerBaseSchema.superRefine((value, ctx) => {
  addDuplicateIdIssues(ctx, value.cards, "cards");
});
export type Explainer = z.infer<typeof ExplainerBaseSchema>;

/** Non-throwing, strict write-path check; never use it to read a stored payload. */
export function safeParseExplainer(
  json: unknown,
): ReturnType<typeof ExplainerSchema.safeParse> {
  return ExplainerSchema.safeParse(json);
}

/** Steps from each older explainer version to the next — none exist yet. */
export const EXPLAINER_MIGRATIONS: PayloadMigrations = {};

const ExplainerReadSchema = lenient(ExplainerSchema);

/** Reads a *stored* explainer. Same contract as `readActivityDefinition`. */
export function readExplainer(
  json: unknown,
): ReturnType<typeof ExplainerSchema.safeParse> {
  return ExplainerReadSchema.safeParse(
    migratePayload(json, EXPLAINER_MIGRATIONS),
  );
}
