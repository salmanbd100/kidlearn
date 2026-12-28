import {
  ExplainerSchema,
  QUIZ_QUESTION_SCHEMAS,
  QuizQuestionSchema,
  type QuizQuestionType,
  quizGenerationQuestionSchema,
} from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { type ZodTypeAny, z } from "zod";
import { buildExplainerGenerationSchema } from "../schemas/explainer.js";
import { buildLessonBodyOutputSchema } from "../schemas/lesson.js";
import { buildQuizGenerationOutputSchema } from "../schemas/quiz.js";
import { buildStoryGenerationOutputSchema } from "../schemas/story.js";
import {
  GEMINI_ACCEPTED_KEYWORDS,
  STRICT_ACCEPTED_KEYWORDS,
  stripOpenAiNulls,
  toAnthropicSchema,
  toGeminiSchema,
  toOpenAiSchema,
} from "./schema-adapters.js";

const GENERATION_SCHEMAS: [string, ZodTypeAny][] = [
  ["lesson body", buildLessonBodyOutputSchema(["en", "bn"])],
  [
    "story",
    buildStoryGenerationOutputSchema({ languages: ["en", "bn"], pageCount: 6 }),
  ],
  ["quiz", buildQuizGenerationOutputSchema(6)],
  ["quiz question union", QuizQuestionSchema],
  ["explainer", ExplainerSchema],
  ["explainer generation", buildExplainerGenerationSchema("CLASS_3")],
  ...Object.keys(QUIZ_QUESTION_SCHEMAS).map((format): [string, ZodTypeAny] => [
    `generated question (${format})`,
    quizGenerationQuestionSchema(format as QuizQuestionType, "easy"),
  ]),
  ...Object.entries(QUIZ_QUESTION_SCHEMAS).map(
    ([format, schema]): [string, ZodTypeAny] => [
      `quiz question (${format})`,
      schema,
    ],
  ),
];

type Node = Record<string, unknown>;

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Every schema node in the tree, skipping field names (`properties`' keys are names, not keywords). */
function nodes(schema: unknown): Node[] {
  if (Array.isArray(schema)) return schema.flatMap(nodes);
  if (!isNode(schema)) return [];
  const children = Object.entries(schema).flatMap(([keyword, value]) =>
    keyword === "properties" && isNode(value)
      ? Object.values(value).flatMap(nodes)
      : nodes(value),
  );
  return [schema, ...children];
}

function keywordsOf(node: Node): string[] {
  return Object.keys(node);
}

describe.each(GENERATION_SCHEMAS)("%s", (_name, schema) => {
  it("uses only keywords Gemini's responseJsonSchema accepts", () => {
    for (const node of nodes(toGeminiSchema(schema))) {
      for (const keyword of keywordsOf(node)) {
        expect(GEMINI_ACCEPTED_KEYWORDS, keyword).toContain(keyword);
      }
    }
  });

  it.each([
    ["Anthropic", toAnthropicSchema],
    ["OpenAI", toOpenAiSchema],
  ])(
    "stays inside %s's strict subset, with every object closed",
    (provider, adapt) => {
      const all = nodes(adapt(schema));
      expect(all.length).toBeGreaterThan(1);
      for (const node of all) {
        for (const keyword of keywordsOf(node)) {
          const allowed =
            STRICT_ACCEPTED_KEYWORDS.has(keyword) ||
            (provider === "Anthropic" &&
              keyword === "minItems" &&
              Number(node.minItems) <= 1);
          expect(allowed, `${provider} received "${keyword}"`).toBe(true);
        }
        if (node.type === "object")
          expect(node.additionalProperties).toBe(false);
      }
    },
  );

  it("lists every property as required for OpenAI", () => {
    for (const node of nodes(toOpenAiSchema(schema))) {
      if (!isNode(node.properties)) continue;
      expect(node.required).toEqual(Object.keys(node.properties));
    }
  });
});

// Anthropic refuses a structured-output schema past these, and the router does not fall back past a 400.
describe.each(GENERATION_SCHEMAS.filter(([name]) => /generat/.test(name)))(
  "%s within Anthropic's complexity limits",
  (_name, schema) => {
    it("has at most 24 optional properties and 16 unions", () => {
      const all = nodes(toAnthropicSchema(schema));
      const optional = all.reduce((sum, node) => {
        if (!isNode(node.properties)) return sum;
        const required = Array.isArray(node.required) ? node.required : [];
        return sum + Object.keys(node.properties).length - required.length;
      }, 0);

      expect(optional).toBeLessThanOrEqual(24);
      expect(all.filter((node) => "anyOf" in node).length).toBeLessThanOrEqual(
        16,
      );
    });
  },
);

describe("stripOpenAiNulls", () => {
  const Shape = z.discriminatedUnion("kind", [
    z
      .object({
        kind: z.literal("a"),
        label: z.string(),
        hint: z.string().optional(),
      })
      .strict(),
    z
      .object({
        kind: z.literal("b"),
        count: z.number(),
        note: z.string().nullable(),
        extra: z.string().optional(),
      })
      .strict(),
  ]);
  const Wrapper = z
    .object({ items: z.array(Shape), caption: z.string().optional() })
    .strict();

  it("drops the nulls OpenAI writes for optional fields, so Zod accepts the answer", () => {
    const answer = {
      items: [
        { kind: "a", label: "x", hint: null },
        { kind: "b", count: 2, note: null, extra: null },
      ],
      caption: null,
    };
    expect(Wrapper.safeParse(answer).success).toBe(false);

    const stripped = stripOpenAiNulls(answer, Wrapper);

    expect(Wrapper.parse(stripped)).toEqual({
      items: [
        { kind: "a", label: "x" },
        // `note` is nullable and required: its null is the model's answer, not padding.
        { kind: "b", count: 2, note: null },
      ],
    });
  });

  it("keeps a present optional value", () => {
    expect(stripOpenAiNulls({ items: [], caption: "hi" }, Wrapper)).toEqual({
      items: [],
      caption: "hi",
    });
  });
});
