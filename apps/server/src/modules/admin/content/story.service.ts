import {
  type ContentStatus,
  type GradeLevel,
  type Language,
  Prisma,
} from "@kidlearn/db";
import { prisma } from "../../../config/prisma.js";
import { ApiError } from "../../../shared/errors/errors.js";
import { withSerializationRetry } from "../../../shared/utils/serializable-retry.js";
import { assertTransition } from "../../content/content-status.service.js";

type Localized = { en: string; bn: string };

export type AdminStorySummaryDto = {
  id: string;
  slug: string;
  title: string;
  theme: string;
  worldId: string;
  gradeLevels: GradeLevel[];
  status: ContentStatus;
  translations: Localized;
  pageCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type AdminStoryDto = AdminStorySummaryDto & {
  moral: Localized;
  coverImageUrl: string | null;
  pages: Array<{
    pageNumber: number;
    illustrationUrl: string | null;
    text: Localized;
  }>;
};

const summarySelect = {
  id: true,
  slug: true,
  title: true,
  theme: true,
  worldId: true,
  gradeLevels: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  translations: { select: { language: true, title: true, moral: true } },
  _count: { select: { pages: true } },
} satisfies Prisma.StorySelect;

const detailSelect = {
  ...summarySelect,
  coverAsset: { select: { url: true } },
  pages: {
    orderBy: { sortOrder: "asc" },
    select: {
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
    worldId: row.worldId,
    gradeLevels: row.gradeLevels,
    status: row.status,
    translations: localize(row.translations, ({ title }) => title),
    pageCount: row._count.pages,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listStories(options: {
  includeArchived: boolean;
}): Promise<AdminStorySummaryDto[]> {
  const rows = await prisma.story.findMany({
    where: options.includeArchived ? {} : { status: { not: "archived" } },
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
    coverImageUrl: row.coverAsset?.url ?? null,
    pages: row.pages.map((page, index) => ({
      pageNumber: index + 1,
      illustrationUrl: page.illustrationAsset?.url ?? null,
      text: localize(page.translations, ({ text }) => text),
    })),
  };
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
          select: { status: true },
        });
        if (!current) throw ApiError.notFound("No such story");
        assertTransition(current.status, to);
        await tx.story.update({ where: { id }, data: { status: to } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );
  return getStory(id);
}
