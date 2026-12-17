/**
 * Declarative teaching diagrams for explainer cards (spec 44, `design.md` "Diagrams (spec 44)").
 * The payload carries numbers, labels and asset refs only — never SVG, paths or styles — so the
 * family is closed: a new kind is a schema and renderer change, not content.
 */
import { z } from "zod";
import { ImageAssetRefSchema, LocalizedTextSchema } from "../primitives.js";

export const NUMBER_LINE_MAX_SPAN = 100;
export const NUMBER_LINE_MAX_TICKS = 21;
export const BAR_CHART_MAX_VALUE = 1000;

/** Without one, the renderer builds the accessible name from the data. */
const caption = LocalizedTextSchema.optional();

export const NumberLineSpecSchema = z
  .object({
    kind: z.literal("number-line"),
    min: z.number().int(),
    max: z.number().int(),
    step: z.number().int().positive(),
    marks: z.array(z.number().int()).max(NUMBER_LINE_MAX_TICKS).optional(),
    jumps: z
      .array(
        z.object({ from: z.number().int(), to: z.number().int() }).strict(),
      )
      .max(6)
      .optional(),
    highlight: z.array(z.number().int()).max(NUMBER_LINE_MAX_TICKS).optional(),
    caption,
  })
  .strict();
export type NumberLineSpec = z.infer<typeof NumberLineSpecSchema>;

export const TenFrameSpecSchema = z
  .object({
    kind: z.literal("ten-frame"),
    frames: z.union([z.literal(1), z.literal(2)]),
    filled: z.number().int().min(0).max(20),
    /** Counters from this index on take the second colour — a number bond such as 7 + 3. */
    colourSplit: z.number().int().min(0).max(20).optional(),
    caption,
  })
  .strict();
export type TenFrameSpec = z.infer<typeof TenFrameSpecSchema>;

const FractionSchema = z
  .object({
    parts: z.number().int().min(2).max(12),
    shaded: z.number().int().min(0).max(12),
  })
  .strict();

export const FractionBarSpecSchema = z
  .object({
    kind: z.literal("fraction-bar"),
    parts: z.number().int().min(2).max(12),
    shaded: z.number().int().min(0).max(12),
    compareWith: FractionSchema.optional(),
    caption,
  })
  .strict();
export type FractionBarSpec = z.infer<typeof FractionBarSpecSchema>;

export const LabelledImageSpecSchema = z
  .object({
    kind: z.literal("labelled-image"),
    image: ImageAssetRefSchema,
    labels: z
      .array(
        z
          .object({
            /** Fractions of the image's width and height, from the top-left. */
            x: z.number().min(0).max(1),
            y: z.number().min(0).max(1),
            text: LocalizedTextSchema,
          })
          .strict(),
      )
      .min(1)
      .max(6),
    caption,
  })
  .strict();
export type LabelledImageSpec = z.infer<typeof LabelledImageSpecSchema>;

export const BarChartSpecSchema = z
  .object({
    kind: z.literal("bar-chart"),
    bars: z
      .array(
        z
          .object({
            label: LocalizedTextSchema,
            value: z.number().min(0).max(BAR_CHART_MAX_VALUE),
          })
          .strict(),
      )
      .min(2)
      .max(6),
    /** The axis top; defaults to the largest value. */
    max: z.number().positive().max(BAR_CHART_MAX_VALUE).optional(),
    unit: LocalizedTextSchema.optional(),
    caption,
  })
  .strict();
export type BarChartSpec = z.infer<typeof BarChartSpecSchema>;

function addIssue(
  ctx: z.RefinementCtx,
  path: (string | number)[],
  message: string,
): void {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
}

function addNumberLineIssues(spec: NumberLineSpec, ctx: z.RefinementCtx) {
  const span = spec.max - spec.min;
  if (span <= 0) {
    addIssue(ctx, ["max"], "max must be greater than min");
    return;
  }
  if (span > NUMBER_LINE_MAX_SPAN) {
    addIssue(ctx, ["max"], `max - min must be at most ${NUMBER_LINE_MAX_SPAN}`);
  }
  if (span % spec.step !== 0) {
    addIssue(ctx, ["step"], "step must divide max - min evenly");
  } else if (span / spec.step + 1 > NUMBER_LINE_MAX_TICKS) {
    addIssue(
      ctx,
      ["step"],
      `a number line has at most ${NUMBER_LINE_MAX_TICKS} ticks`,
    );
  }
  const inRange = (value: number) => value >= spec.min && value <= spec.max;
  // The renderer draws marks and highlights on ticks only, so one between ticks would vanish.
  for (const field of ["marks", "highlight"] as const) {
    spec[field]?.forEach((value, index) => {
      if (!inRange(value)) addIssue(ctx, [field, index], "outside the line");
      else if ((value - spec.min) % spec.step !== 0) {
        addIssue(ctx, [field, index], "not on a tick");
      }
    });
  }
  spec.jumps?.forEach((jump, index) => {
    if (!inRange(jump.from)) {
      addIssue(ctx, ["jumps", index, "from"], "outside the line");
    }
    if (!inRange(jump.to)) {
      addIssue(ctx, ["jumps", index, "to"], "outside the line");
    }
    if (jump.from === jump.to) {
      addIssue(ctx, ["jumps", index, "to"], "a jump must move");
    }
  });
}

function addDiagramIssues(spec: DiagramSpec, ctx: z.RefinementCtx): void {
  switch (spec.kind) {
    case "number-line":
      addNumberLineIssues(spec, ctx);
      return;
    case "ten-frame":
      if (spec.filled > 10 * spec.frames) {
        addIssue(ctx, ["filled"], `at most ${10 * spec.frames} counters`);
      }
      if (spec.colourSplit !== undefined && spec.colourSplit > spec.filled) {
        addIssue(ctx, ["colourSplit"], "colourSplit cannot exceed filled");
      }
      return;
    case "fraction-bar":
      if (spec.shaded > spec.parts) {
        addIssue(ctx, ["shaded"], "shaded cannot exceed parts");
      }
      if (
        spec.compareWith &&
        spec.compareWith.shaded > spec.compareWith.parts
      ) {
        addIssue(ctx, ["compareWith", "shaded"], "shaded cannot exceed parts");
      }
      return;
    case "labelled-image":
      return;
    case "bar-chart":
      if (spec.max !== undefined) {
        const max = spec.max;
        spec.bars.forEach((bar, index) => {
          if (bar.value > max) {
            addIssue(ctx, ["bars", index, "value"], "value exceeds max");
          }
        });
      }
      return;
  }
}

/** `satisfies` makes a kind no union member declares a compile error. */
export const DIAGRAM_KINDS = [
  "number-line",
  "ten-frame",
  "fraction-bar",
  "labelled-image",
  "bar-chart",
] as const satisfies readonly DiagramSpec["kind"][];
export type DiagramKind = (typeof DIAGRAM_KINDS)[number];

const DiagramSpecUnionSchema = z.discriminatedUnion("kind", [
  NumberLineSpecSchema,
  TenFrameSpecSchema,
  FractionBarSpecSchema,
  LabelledImageSpecSchema,
  BarChartSpecSchema,
]);

export const DiagramSpecSchema =
  DiagramSpecUnionSchema.superRefine(addDiagramIssues);
export type DiagramSpec = z.infer<typeof DiagramSpecUnionSchema>;
