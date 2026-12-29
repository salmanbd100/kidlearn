import type { ContentStatus } from "@kidlearn/db";
import {
  ALLOWED_CONTENT_TRANSITIONS,
  CONTENT_STATUSES,
  isContentEditable,
  nextContentStatuses,
  readExplainer,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import { ApiError } from "../../shared/errors/errors.js";

export const CONTENT_STATUS_VALUES =
  CONTENT_STATUSES satisfies readonly ContentStatus[];

// Lives in `@kidlearn/types` so the CMS renders its transition buttons from the same table.
export const ALLOWED_TRANSITIONS: Record<
  ContentStatus,
  readonly ContentStatus[]
> = ALLOWED_CONTENT_TRANSITIONS;

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: ContentStatus): ContentStatus[] {
  return nextContentStatuses(from);
}

export function assertTransition(from: ContentStatus, to: ContentStatus): void {
  if (canTransition(from, to)) return;

  throw ApiError.conflict(`Invalid status transition ${from} → ${to}`, {
    code: "INVALID_TRANSITION",
    from,
    to,
    allowed: nextStatuses(from),
  });
}

export function assertEditable(status: ContentStatus): void {
  if (isContentEditable(status)) return;

  throw ApiError.conflict(
    `A ${status} row cannot be edited — move it back to draft first`,
    {
      code: "EDIT_REQUIRES_UNPUBLISH",
      status,
      allowed: nextStatuses(status),
    },
  );
}

/** Asset URLs a quiz's questions link that the media library does not hold; a publish refuses them. */
export async function readQuizUnregisteredUrls(
  quizId: string,
  tx: Pick<typeof prisma, "quizQuestion" | "mediaAsset"> = prisma,
): Promise<string[]> {
  const questions = await tx.quizQuestion.findMany({
    where: { quizId },
    select: { definition: true },
  });

  return readUnregisteredUrls(
    questions.map((question) => question.definition),
    tx,
  );
}

export async function readActivityUnregisteredUrls(
  activityId: string,
  tx: Pick<typeof prisma, "activity" | "mediaAsset"> = prisma,
): Promise<string[]> {
  const activity = await tx.activity.findUnique({
    where: { id: activityId },
    select: { definition: true },
  });

  return activity ? readUnregisteredUrls([activity.definition], tx) : [];
}

/** A lesson's own guard: its explainer's assets, plus whether it has an explainer that would play (spec 44). */
export type LessonGuard = { unregisteredUrls: string[]; hasExplainer: boolean };

export async function readLessonGuard(
  lessonId: string,
  tx: Pick<typeof prisma, "lesson" | "mediaAsset"> = prisma,
): Promise<LessonGuard> {
  const lesson = await tx.lesson.findUnique({
    where: { id: lessonId },
    select: { explainer: true },
  });
  if (!lesson || lesson.explainer === null) {
    return { unregisteredUrls: [], hasExplainer: false };
  }

  return {
    unregisteredUrls: await readUnregisteredUrls([lesson.explainer], tx),
    hasExplainer: readExplainer(lesson.explainer).success,
  };
}

// Lessons published before spec 44 keep playing with an empty Explain step; from now on a publish needs cards.
export function assertExplainerPresent(hasExplainer: boolean): void {
  if (hasExplainer) return;

  throw ApiError.conflict(
    "A lesson needs 3–6 valid explainer cards before it can be published",
    { code: "EXPLAINER_REQUIRED" },
  );
}

export function collectAssetUrls(
  value: unknown,
  into = new Set<string>(),
): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectAssetUrls(item, into);
  } else if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      if (key === "url" && typeof child === "string") into.add(child);
      else collectAssetUrls(child, into);
    }
  }
  return into;
}

/** Asset URLs inside these payloads that the media library does not hold. */
export async function readUnregisteredUrls(
  definitions: readonly unknown[],
  tx: Pick<typeof prisma, "mediaAsset">,
): Promise<string[]> {
  const urls = new Set<string>();
  for (const definition of definitions) collectAssetUrls(definition, urls);
  if (urls.size === 0) return [];

  const assets = await tx.mediaAsset.findMany({
    where: { url: { in: [...urls] } },
    select: { url: true },
  });
  const known = new Set(assets.map((asset) => asset.url));

  return [...urls].filter((url) => !known.has(url));
}

// The payload schema accepts any https URL, so this stops links to unreviewed
// hosts. It sits on publish, not save, because a draft may point at a
// placeholder until its assets are attached; editors only pick from the library.
export function assertAssetsRegistered(unregisteredUrls: readonly string[]) {
  if (unregisteredUrls.length === 0) return;

  throw ApiError.conflict(
    "Content links to media that is not in the media library — pick it from the library before publishing",
    { code: "UNREGISTERED_ASSET", urls: unregisteredUrls },
  );
}
