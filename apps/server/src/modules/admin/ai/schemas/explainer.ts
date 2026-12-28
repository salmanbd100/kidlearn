/**
 * What the model is asked for in the explainer step (spec 46): file 44's card with `illustrationPrompt` added, and
 * narration left out because it is recorded later. Deliberately lean — strict structured output caps a schema's
 * optional properties (Anthropic: 24), so renderer-derivable captions are not offered.
 */
import type { GradeLevel } from "@kidlearn/db";
import {
  BarChartSpecSchema,
  type Explainer,
  type ExplainerCard,
  ExplainerLayoutSchema,
  ExplainerSchema,
  FractionBarSpecSchema,
  LabelledImageSpecSchema,
  LocalizedTextSchema,
  NumberLineSpecSchema,
  SCHEMA_VERSION,
  TenFrameSpecSchema,
} from "@kidlearn/types";
import { z } from "zod";
import { CLASS_RULES } from "../prompts/class-rules.js";

const GeneratedImageSchema = z
  .object({
    kind: z.literal("image"),
    url: z.string().min(1),
    alt: LocalizedTextSchema,
  })
  .strict();

const GeneratedDiagramSchema = z.discriminatedUnion("kind", [
  NumberLineSpecSchema.omit({ caption: true }),
  TenFrameSpecSchema.omit({ caption: true }),
  FractionBarSpecSchema.omit({ caption: true }),
  LabelledImageSpecSchema.omit({ caption: true }).extend({
    image: GeneratedImageSchema,
  }),
  BarChartSpecSchema.omit({ caption: true }),
]);

const GeneratedCardSchema = z
  .object({
    id: z.string().min(1),
    layout: ExplainerLayoutSchema,
    title: LocalizedTextSchema,
    body: LocalizedTextSchema,
    image: GeneratedImageSchema.optional(),
    diagram: GeneratedDiagramSchema.optional(),
    keyTerm: LocalizedTextSchema.optional(),
    illustrationPrompt: z
      .string()
      .min(1)
      .optional()
      .describe(
        "English brief for the illustrator. Required on a card with a picture.",
      ),
  })
  .strict();

export type GeneratedExplainerCard = z.infer<typeof GeneratedCardSchema>;

export interface GeneratedExplainer {
  schemaVersion: typeof SCHEMA_VERSION;
  cards: GeneratedExplainerCard[];
}

export function buildExplainerGenerationSchema(
  grade: GradeLevel,
): z.ZodType<GeneratedExplainer, z.ZodTypeDef, unknown> {
  const [fewest, most] = CLASS_RULES[grade].cardCount;

  return z
    .object({
      schemaVersion: z.literal(SCHEMA_VERSION),
      cards: z.array(GeneratedCardSchema).min(fewest).max(most),
    })
    .strict()
    .superRefine((value, ctx) => {
      value.cards.forEach((card, index) => {
        const hasPicture =
          card.image !== undefined || card.diagram?.kind === "labelled-image";
        if (hasPicture && card.illustrationPrompt === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["cards", index, "illustrationPrompt"],
            message: "a card with a picture needs an illustrationPrompt",
          });
        }
      });

      // The stored payload's own rules, so a bad card is retried rather than failing the write.
      const stored = ExplainerSchema.safeParse(stripIllustrationPrompts(value));
      if (!stored.success) {
        for (const issue of stored.error.issues) ctx.addIssue(issue);
      }
    });
}

/** The child's payload carries no prompt text (spec 46 D5); it stays in the job's `rawOutput.parsed`. */
export function stripIllustrationPrompts(explainer: GeneratedExplainer): {
  schemaVersion: Explainer["schemaVersion"];
  cards: ExplainerCard[];
} {
  return {
    schemaVersion: explainer.schemaVersion,
    cards: explainer.cards.map(({ illustrationPrompt: _, ...card }) => card),
  };
}
