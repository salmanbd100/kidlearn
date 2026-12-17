import type { ZodTypeAny } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";

// One Zod schema, adapted to each provider's subset of JSON Schema (ai-integration-guide §5.6). The JSON Schema only
// steers the model: runGenerationJob validates the full Zod schema afterwards, so dropping a constraint here loses
// nothing but a hint.

type JsonSchema = Record<string, unknown>;

function isSchema(value: unknown): value is JsonSchema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toJsonSchema(schema: ZodTypeAny): unknown {
  return zodToJsonSchema(schema, {
    target: "jsonSchema7",
    $refStrategy: "none",
  });
}

/** Keywords whose value is a map of *field name* to sub-schema, not more keywords. */
const SUBSCHEMA_MAPS = new Set(["properties", "$defs"]);

/** Keywords whose value is a sub-schema, or a list of them. */
const SUBSCHEMAS = new Set([
  "items",
  "prefixItems",
  "additionalProperties",
  "anyOf",
  "oneOf",
]);

function mapSubschemas(
  keyword: string,
  value: unknown,
  adapt: (node: unknown) => unknown,
): unknown {
  if (SUBSCHEMA_MAPS.has(keyword) && isSchema(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([field, sub]) => [field, adapt(sub)]),
    );
  }
  if (SUBSCHEMAS.has(keyword)) {
    return Array.isArray(value) ? value.map(adapt) : adapt(value);
  }
  return value;
}

// ---- Gemini: responseJsonSchema accepts a keyword allow-list ------------------------------------------------------

export const GEMINI_ACCEPTED_KEYWORDS = new Set([
  "$id",
  "$defs",
  "$ref",
  "$anchor",
  "type",
  "format",
  "title",
  "description",
  "enum",
  "items",
  "prefixItems",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "anyOf",
  "oneOf",
  "properties",
  "additionalProperties",
  "required",
  "propertyOrdering",
]);

function geminiNode(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(geminiNode);
  if (!isSchema(node)) return node;

  const out: JsonSchema = {};
  for (const [keyword, value] of Object.entries(node)) {
    if (keyword === "const") {
      out.enum = [value];
      continue;
    }
    if (!GEMINI_ACCEPTED_KEYWORDS.has(keyword)) continue;
    out[keyword] = mapSubschemas(keyword, value, geminiNode);
  }
  return out;
}

export function toGeminiSchema(schema: ZodTypeAny): unknown {
  return geminiNode(toJsonSchema(schema));
}

// ---- Anthropic and OpenAI: strict structured output ---------------------------------------------------------------

/** What both strict modes accept: structure and enums, no value constraints (Zod enforces those afterwards). */
export const STRICT_ACCEPTED_KEYWORDS = new Set([
  "type",
  "title",
  "description",
  "enum",
  "const",
  "items",
  "anyOf",
  "properties",
  "additionalProperties",
  "required",
]);

/** Anthropic accepts `minItems` of 0 or 1 only; larger values are dropped like every other constraint. */
const ANTHROPIC_MAX_MIN_ITEMS = 1;

function strictNode(node: unknown, provider: "anthropic" | "openai"): unknown {
  if (Array.isArray(node)) return node.map((one) => strictNode(one, provider));
  if (!isSchema(node)) return node;

  const adapt = (sub: unknown) => strictNode(sub, provider);
  const out: JsonSchema = {};
  for (const [keyword, value] of Object.entries(node)) {
    // Neither provider takes oneOf; a discriminated union reads the same as anyOf to a model.
    if (keyword === "oneOf") {
      out.anyOf = mapSubschemas("anyOf", value, adapt);
      continue;
    }
    if (
      keyword === "minItems" &&
      provider === "anthropic" &&
      typeof value === "number" &&
      value <= ANTHROPIC_MAX_MIN_ITEMS
    ) {
      out.minItems = value;
      continue;
    }
    if (!STRICT_ACCEPTED_KEYWORDS.has(keyword)) continue;
    out[keyword] = mapSubschemas(keyword, value, adapt);
  }

  if (out.type === "object" || isSchema(out.properties)) {
    // Both strict modes require a closed object; a record-like open map cannot be expressed and is refused upstream.
    out.additionalProperties = false;
    if (provider === "openai") makeEveryPropertyRequired(out);
  }
  return out;
}

/** OpenAI strict mode: every property listed in `required`, so an optional one becomes nullable instead. */
function makeEveryPropertyRequired(object: JsonSchema): void {
  const properties = isSchema(object.properties) ? object.properties : {};
  const required = new Set(
    Array.isArray(object.required) ? object.required : [],
  );
  for (const [field, sub] of Object.entries(properties)) {
    if (!required.has(field)) properties[field] = nullable(sub);
  }
  object.required = Object.keys(properties);
}

function nullable(schema: unknown): JsonSchema {
  return { anyOf: [schema, { type: "null" }] };
}

export function toAnthropicSchema(schema: ZodTypeAny): JsonSchema {
  const adapted = strictNode(toJsonSchema(schema), "anthropic");
  return isSchema(adapted) ? adapted : {};
}

export function toOpenAiSchema(schema: ZodTypeAny): JsonSchema {
  const adapted = strictNode(toJsonSchema(schema), "openai");
  return isSchema(adapted) ? adapted : {};
}

/**
 * Undo `makeEveryPropertyRequired`: removes a `null` the model wrote for a property the original schema left
 * optional, so Zod sees the field absent. A `null` for a required property is the model's own answer and stays.
 */
export function stripOpenAiNulls(value: unknown, schema: ZodTypeAny): unknown {
  return stripNulls(value, toJsonSchema(schema));
}

function stripNulls(value: unknown, schema: unknown): unknown {
  if (!isSchema(schema)) return value;

  const branches = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(branches)) {
    const branch = branches.find((one) => matchesShape(value, one));
    return branch === undefined ? value : stripNulls(value, branch);
  }

  if (Array.isArray(value)) {
    return value.map((item) => stripNulls(item, schema.items));
  }

  if (isSchema(value) && isSchema(schema.properties)) {
    const required = new Set(
      Array.isArray(schema.required) ? schema.required : [],
    );
    const out: JsonSchema = {};
    for (const [field, fieldValue] of Object.entries(value)) {
      if (fieldValue === null && !required.has(field)) continue;
      out[field] = stripNulls(fieldValue, schema.properties[field]);
    }
    return out;
  }

  return value;
}

/** Which union branch a value was written against: every required field present, and every single-value enum equal. */
function matchesShape(value: unknown, schema: unknown): boolean {
  if (!isSchema(schema)) return false;
  if (!isSchema(value)) {
    return schema.type !== "object" && !isSchema(schema.properties);
  }
  if (!isSchema(schema.properties)) return false;

  const required = Array.isArray(schema.required) ? schema.required : [];
  if (!required.every((field) => typeof field === "string" && field in value)) {
    return false;
  }
  return Object.entries(schema.properties).every(([field, sub]) => {
    if (!isSchema(sub)) return true;
    const fixed =
      "const" in sub
        ? [sub.const]
        : Array.isArray(sub.enum) && sub.enum.length === 1
          ? sub.enum
          : undefined;
    return (
      fixed === undefined || !(field in value) || value[field] === fixed[0]
    );
  });
}
