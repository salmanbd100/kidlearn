import {
  type AiJobDetail,
  LOCALES,
  type Locale,
  type LocalizedText,
  type ReviewIssue,
} from "@kidlearn/types";

/** A localised field of the draft that no richer preview shows: a lesson's title and intro, a story's pages. */
export interface DraftTextField {
  path: string;
  text: Partial<LocalizedText>;
}

export const cardAnchor = (index: number) => `draft-card-${index}`;
export const questionAnchor = (id: string) => `draft-question-${id}`;
export const textAnchor = (path: string) =>
  `draft-text-${tokens(path).join("-")}`;

/** Worn by everything an issue can link to: `:target` highlights it, and the margin keeps it clear of the header. */
export const REVIEW_TARGET_CLASS =
  "scroll-mt-24 target:ring-2 target:ring-ring target:ring-offset-2";

// These have previews of their own, which also follow a reviewer's edits.
const PREVIEWED_ELSEWHERE = new Set([
  "explainer",
  "quizQuestions",
  "questions",
]);

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null;
}

/** `rawOutput` is an audit record of no fixed shape, so every step down is checked. */
function at(value: unknown, ...keys: (string | number)[]): unknown {
  return keys.reduce<unknown>(
    (current, key) => (isObject(current) ? current[key] : undefined),
    value,
  );
}

function tokens(path: string): string[] {
  return path.match(/[^.[\]\s]+/g) ?? [];
}

export function draftTextFields(rawOutput: unknown): DraftTextField[] {
  const parsed = at(rawOutput, "parsed");
  if (!isObject(parsed)) return [];
  return Object.entries(parsed).flatMap(([key, value]) =>
    PREVIEWED_ELSEWHERE.has(key) ? [] : collect(value, key),
  );
}

function collect(value: unknown, path: string): DraftTextField[] {
  if (!isObject(value)) return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collect(item, `${path}[${index}]`));
  }
  const text = readLocalized(value);
  if (text !== undefined) return [{ path, text }];
  return Object.entries(value).flatMap(([key, child]) =>
    collect(child, `${path}.${key}`),
  );
}

function readLocalized(value: Json): Partial<LocalizedText> | undefined {
  const entries = Object.entries(value);
  const isLocalized =
    entries.length > 0 &&
    entries.every(
      ([key, child]) =>
        LOCALES.some((locale) => locale === key) && typeof child === "string",
    );
  return isLocalized ? value : undefined;
}

/**
 * The element on the page an issue's `path` names, or undefined. A model wrote the path, so it may point at nothing;
 * and it counts within the draft, while a quiz on the page may hold older questions too — hence the lookup by id.
 */
export function anchorForPath(
  path: string,
  job: Pick<AiJobDetail, "rawOutput" | "entities">,
): string | undefined {
  const [root, second, third] = tokens(path);

  if (root === "explainer" && second === "cards" && third !== undefined) {
    const id = at(job.rawOutput, "parsed", "explainer", "cards", third, "id");
    const cards = job.entities.flatMap((one) => one.explainer?.cards ?? []);
    const index = cards.findIndex((card) => card.id === id);
    return index === -1 ? undefined : cardAnchor(index);
  }

  if (
    (root === "quizQuestions" || root === "questions") &&
    second !== undefined
  ) {
    const id = at(job.rawOutput, "entities", "questionIds", second);
    const isShown = job.entities.some((one) =>
      one.questions?.some((question) => question.id === id),
    );
    return typeof id === "string" && isShown ? questionAnchor(id) : undefined;
  }

  const wanted = tokens(path);
  const field = draftTextFields(job.rawOutput).find((one) =>
    tokens(one.path).every((token, index) => token === wanted[index]),
  );
  return field === undefined ? undefined : textAnchor(field.path);
}

/** The one language an issue is about: the last step of its path, or what the judge said when the path does not say. */
export function issueLocale(
  issue: Pick<ReviewIssue, "path" | "locale">,
): Locale | undefined {
  const last = tokens(issue.path).at(-1);
  return LOCALES.find((locale) => locale === last) ?? issue.locale;
}

export function presentLocales(text: Partial<LocalizedText>): Locale[] {
  return LOCALES.filter((locale) => text[locale] !== undefined);
}
