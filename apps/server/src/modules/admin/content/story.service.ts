import {
  type ContentStatus,
  type GradeLevel,
  type Language,
  Prisma,
} from "@kidlearn/db";
import {
  LOCALES,
  readQuizQuestion,
  STORY_PAGE_BOUNDS,
  STORY_QUIZ_BOUNDS,
  type StoryQuiz,
} from "@kidlearn/types";
import { prisma } from "../../../config/prisma.js";
import { ApiError } from "../../../shared/errors/errors.js";
import { withSerializationRetry } from "../../../shared/utils/serializable-retry.js";
import { asContentConflict } from "../../../shared/utils/slug-conflict.js";
import {
  assertAssetsRegistered,
  assertEditable,
  assertTransition,
  readUnregisteredUrls,
} from "../../content/content-status.service.js";
import type {
  StoryCreateBody,
  StoryUpdateBody,
} from "../admin-content.schema.js";

type Localized = { en: string; bn: string };

export type AdminStorySummaryDto = {
  id: string;
  slug: string;
  title: string;
  theme: string;
  gradeLevels: GradeLevel[];
  status: ContentStatus;
  translations: Localized;
  pageCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminStoryDto = AdminStorySummaryDto & {
  moral: Localized;
  coverAssetId: string | null;
  coverImageUrl: string | null;
  pages: Array<{
    id: string;
    pageNumber: number;
    illustrationAssetId: string | null;
    illustrationUrl: string | null;
    text: Localized;
  }>;
  quiz: StoryQuiz;
};

const summarySelect = {
  id: true,
  slug: true,
  title: true,
  theme: true,
  gradeLevels: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  translations: { select: { language: true, title: true, moral: true } },
  _count: { select: { pages: true } },
} satisfies Prisma.StorySelect;

const detailSelect = {
  ...summarySelect,
  coverAssetId: true,
  coverAsset: { select: { url: true } },
  quiz: true,
  pages: {
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      illustrationAssetId: true,
      illustrationAsset: { select: { url: true } },
      translations: { select: { language: true, text: true } },
    },
  },
} satisfies Prisma.StorySelect;

type SummaryRow = Prisma.StoryGetPayload<{ select: typeof summarySelect }>;

function localize<TRow extends { language: Language }>(
  rows: readonly TRow[],
  read: (row: TRow) => string | null,
): Localized {
  const forLanguage = (language: Language): string => {
    const row = rows.find((one) => one.language === language);
    return row === undefined ? "" : (read(row) ?? "");
  };
  return { en: forLanguage("en"), bn: forLanguage("bn") };
}

function toSummary(row: SummaryRow): AdminStorySummaryDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    theme: row.theme,
    gradeLevels: row.gradeLevels,
    status: row.status,
    translations: localize(row.translations, ({ title }) => title),
    pageCount: row._count.pages,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listStories(): Promise<AdminStorySummaryDto[]> {
  const rows = await prisma.story.findMany({
    orderBy: { title: "asc" },
    select: summarySelect,
  });
  return rows.map(toSummary);
}

export async function getStory(id: string): Promise<AdminStoryDto> {
  const row = await prisma.story.findUnique({
    where: { id },
    select: detailSelect,
  });
  if (!row) throw ApiError.notFound("No such story");

  return {
    ...toSummary(row),
    moral: localize(row.translations, ({ moral }) => moral),
    coverAssetId: row.coverAssetId,
    coverImageUrl: row.coverAsset?.url ?? null,
    pages: row.pages.map((page, index) => ({
      id: page.id,
      pageNumber: index + 1,
      illustrationAssetId: page.illustrationAssetId,
      illustrationUrl: page.illustrationAsset?.url ?? null,
      text: localize(page.translations, ({ text }) => text),
    })),
    quiz: readStoryQuiz(row.quiz),
  };
}

/** A question that no longer parses is left out, so one bad row does not lock the author out of the story. */
function readStoryQuiz(stored: Prisma.JsonValue): StoryQuiz {
  return (Array.isArray(stored) ? stored : []).flatMap((one) => {
    const parsed = readQuizQuestion(one);
    return parsed.success ? [parsed.data] : [];
  });
}

type Tx = Prisma.TransactionClient;

export async function createStory(
  input: StoryCreateBody,
): Promise<AdminStoryDto> {
  const { id } = await asContentConflict("story", () =>
    prisma.$transaction(async (tx) => {
      await assertPictures(tx, input);
      return tx.story.create({
        data: {
          slug: input.slug,
          title: input.title.en,
          theme: input.theme,
          gradeLevels: input.gradeLevels,
          coverAssetId: input.coverAssetId ?? null,
          quiz: input.quiz,
          translations: {
            create: LOCALES.map((language) => ({
              language,
              title: input.title[language],
              moral: input.moral[language],
            })),
          },
          pages: {
            create: input.pages.map((page, index) => ({
              sortOrder: index + 1,
              illustrationAssetId: page.illustrationAssetId ?? null,
              translations: { create: pageTexts(page.text) },
            })),
          },
        },
        select: { id: true },
      });
    }),
  );
  return getStory(id);
}

export async function updateStory(
  id: string,
  input: StoryUpdateBody,
): Promise<AdminStoryDto> {
  await withSerializationRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const current = await tx.story.findUnique({
          where: { id },
          select: {
            status: true,
            title: true,
            translations: {
              select: { language: true, title: true, moral: true },
            },
          },
        });
        if (!current) throw ApiError.notFound("No such story");
        assertEditable(current.status);
        await assertPictures(tx, input);

        const { title, moral } = input;
        await tx.story.update({
          where: { id },
          data: {
            title: title?.en,
            theme: input.theme,
            gradeLevels: input.gradeLevels,
            coverAssetId: input.coverAssetId,
            quiz: input.quiz,
          },
        });
        if (title || moral) {
          for (const language of LOCALES) {
            const before = current.translations.find(
              (one) => one.language === language,
            );
            await tx.storyTranslation.upsert({
              where: { storyId_language: { storyId: id, language } },
              create: {
                storyId: id,
                language,
                title: title?.[language] ?? current.title,
                moral: moral?.[language],
              },
              // A clip reads the old words aloud, so it goes with them.
              update: {
                title: title?.[language],
                moral: moral?.[language],
                ...(title &&
                  title[language] !== before?.title && {
                    titleAudioAssetId: null,
                  }),
                ...(moral &&
                  moral[language] !== before?.moral && {
                    moralAudioAssetId: null,
                  }),
              },
            });
          }
        }
        if (input.pages) await writePages(tx, id, input.pages);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
  return getStory(id);
}

/** `pages` is the whole book: a page left out is deleted, and the order given is the reading order. */
async function writePages(
  tx: Tx,
  storyId: string,
  pages: NonNullable<StoryUpdateBody["pages"]>,
): Promise<void> {
  const existing = await tx.storyPage.findMany({
    where: { storyId },
    select: {
      id: true,
      translations: { select: { language: true, text: true } },
    },
  });
  const keptIds = pages.flatMap((page) => (page.id ? [page.id] : []));
  const known = new Set(existing.map((page) => page.id));
  if (
    new Set(keptIds).size !== keptIds.length ||
    keptIds.some((pageId) => !known.has(pageId))
  ) {
    throw new ApiError(
      400,
      "VALIDATION_FAILED",
      "A page was sent twice, or is no longer part of this story. Reload it and try again.",
    );
  }

  await tx.storyPage.deleteMany({
    where: { storyId, id: { notIn: keptIds } },
  });
  // Clears the final positions first: (storyId, sortOrder) is unique, so two pages cannot swap directly.
  await tx.storyPage.updateMany({
    where: { storyId },
    data: { sortOrder: { increment: 1000 } },
  });

  for (const [index, page] of pages.entries()) {
    const sortOrder = index + 1;
    if (!page.id) {
      await tx.storyPage.create({
        data: {
          storyId,
          sortOrder,
          illustrationAssetId: page.illustrationAssetId ?? null,
          translations: { create: pageTexts(page.text) },
        },
      });
      continue;
    }

    const storyPageId = page.id;
    await tx.storyPage.update({
      where: { id: storyPageId },
      data: { sortOrder, illustrationAssetId: page.illustrationAssetId },
    });
    const before = existing.find((one) => one.id === storyPageId);
    for (const { language, text } of pageTexts(page.text)) {
      const isUnchanged = before?.translations.some(
        (one) => one.language === language && one.text === text,
      );
      if (isUnchanged) continue;
      await tx.storyPageTranslation.upsert({
        where: { storyPageId_language: { storyPageId, language } },
        create: { storyPageId, language, text },
        // The clip reads the old text aloud, and the word timings are offsets into it.
        update: {
          text,
          narrationAudioAssetId: null,
          narrationTimings: Prisma.DbNull,
        },
      });
    }
  }
}

function pageTexts(text: Localized) {
  return LOCALES.map((language) => ({ language, text: text[language] }));
}

async function assertPictures(
  tx: Tx,
  input: Pick<StoryUpdateBody, "coverAssetId" | "pages">,
): Promise<void> {
  const ids = new Set(
    [
      input.coverAssetId,
      ...(input.pages ?? []).map((page) => page.illustrationAssetId),
    ].filter((id): id is string => typeof id === "string"),
  );
  if (ids.size === 0) return;
  const found = await tx.mediaAsset.count({
    where: { id: { in: [...ids] }, kind: "image" },
  });
  if (found !== ids.size) {
    throw new ApiError(
      400,
      "VALIDATION_FAILED",
      "A picture is not in the media library. Pick it again.",
    );
  }
}

function assertLongEnough(pageCount: number): void {
  if (pageCount >= STORY_PAGE_BOUNDS.min) return;
  throw ApiError.conflict(
    `A story needs at least ${STORY_PAGE_BOUNDS.min} pages before it can be published. This one has ${pageCount}.`,
    { code: "STORY_TOO_SHORT", pageCount },
  );
}

/** No quiz is fine; one too short to be worth starting is not (FR-STORY-10). */
function assertQuizLongEnough(questionCount: number): void {
  if (questionCount === 0 || questionCount >= STORY_QUIZ_BOUNDS.min) return;
  throw ApiError.conflict(
    `A story quiz needs ${STORY_QUIZ_BOUNDS.min} to ${STORY_QUIZ_BOUNDS.max} questions, or none, before the story can be published. This one has ${questionCount}.`,
    { code: "STORY_QUIZ_TOO_SHORT", questionCount },
  );
}

export async function transitionStory(
  id: string,
  to: ContentStatus,
): Promise<AdminStoryDto> {
  await withSerializationRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const current = await tx.story.findUnique({
          where: { id },
          select: {
            status: true,
            quiz: true,
            _count: { select: { pages: true } },
          },
        });
        if (!current) throw ApiError.notFound("No such story");
        assertTransition(current.status, to);
        if (to === "published") {
          assertLongEnough(current._count.pages);
          assertQuizLongEnough(readStoryQuiz(current.quiz).length);
          assertAssetsRegistered(
            await readUnregisteredUrls([current.quiz], tx),
          );
        }
        await tx.story.update({ where: { id }, data: { status: to } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
  return getStory(id);
}
