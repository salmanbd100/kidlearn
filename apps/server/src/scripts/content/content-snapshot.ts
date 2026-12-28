import type {
  ActivityType,
  ContentStatus,
  GradeLevel,
  Language,
  MediaKind,
  Prisma,
  QuizQuestionFormat,
} from "@kidlearn/db";

/** Anything that can read: a client, or a transaction on one. */
export type Reader = Prisma.TransactionClient;

export type PerLanguage<T> = Partial<Record<Language, T>>;

/** One row, with ids of other rows swapped for slugs and media ids for URLs: those are the same in both databases. */
export interface Entry<TFields> {
  id: string;
  key: string;
  status: ContentStatus;
  updatedBy: string | null;
  updatedAt: Date;
  fields: TFields;
}

export interface WorldFields {
  slug: string;
  name: string;
  palette: Prisma.JsonValue;
  mascot: string | null;
  translations: PerLanguage<string>;
}

export interface SubjectFields {
  slug: string;
  name: string;
  sortOrder: number;
  gradeLevels: GradeLevel[];
  translations: PerLanguage<string>;
}

export interface TopicFields extends SubjectFields {
  subject: string;
}

export interface ActivityFields {
  type: ActivityType;
  definition: Prisma.JsonValue;
  schemaVersion: number;
  promptAudio: PerLanguage<string>;
}

export interface QuestionFields {
  id: string;
  format: QuizQuestionFormat;
  definition: Prisma.JsonValue;
  schemaVersion: number;
  audio: PerLanguage<string>;
}

export interface QuizFields {
  title: string | null;
  /** In order. */
  questions: QuestionFields[];
}

export interface LessonFields {
  topic: string;
  world: string;
  slug: string;
  title: string;
  sortOrder: number;
  gradeLevels: GradeLevel[];
  activityId: string | null;
  quizId: string | null;
  conceptsIntroduced: string[];
  explainer: Prisma.JsonValue;
  explainerSchemaVersion: number;
  translations: PerLanguage<{
    title: string;
    introScript: string;
    introAudio: string | null;
  }>;
}

export interface StoryFields {
  slug: string;
  title: string;
  theme: string;
  world: string;
  gradeLevels: GradeLevel[];
  cover: string | null;
  translations: PerLanguage<{
    title: string;
    moral: string | null;
    titleAudio: string | null;
    moralAudio: string | null;
  }>;
  /** In order. */
  pages: {
    picture: string | null;
    translations: PerLanguage<{
      text: string;
      audio: string | null;
      timings: Prisma.JsonValue;
    }>;
  }[];
}

export interface MediaFields {
  url: string;
  kind: MediaKind;
  language: Language | null;
}

export interface ContentSnapshot {
  worlds: Entry<WorldFields>[];
  subjects: Entry<SubjectFields>[];
  topics: Entry<TopicFields>[];
  activities: Entry<ActivityFields>[];
  quizzes: Entry<QuizFields>[];
  lessons: Entry<LessonFields>[];
  stories: Entry<StoryFields>[];
  media: MediaFields[];
  answeredQuestionIds: Set<string>;
}

function perLanguage<TRow extends { language: Language }, TValue>(
  rows: readonly TRow[],
  read: (row: TRow) => TValue | null | undefined,
): PerLanguage<TValue> {
  const values: PerLanguage<TValue> = {};
  // Sorted, so two databases that stored the rows in a different order still compare equal.
  for (const row of [...rows].sort((a, b) =>
    a.language.localeCompare(b.language),
  )) {
    const value = read(row);
    if (value !== null && value !== undefined) values[row.language] = value;
  }
  return values;
}

const URL_ONLY = { select: { url: true } } as const;

/** Content only: nothing here reads a parent, a child or their progress, beyond which questions were ever answered. */
export async function readContent(db: Reader): Promise<ContentSnapshot> {
  const worlds = await db.world.findMany({
    include: { translations: true, mascotAsset: URL_ONLY },
    orderBy: { slug: "asc" },
  });
  const subjects = await db.subject.findMany({
    include: { translations: true },
    orderBy: { sortOrder: "asc" },
  });
  const topics = await db.topic.findMany({
    include: { translations: true, subject: { select: { slug: true } } },
    orderBy: [{ subject: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });
  const activities = await db.activity.findMany({
    include: { translations: { include: { promptAudioAsset: URL_ONLY } } },
  });
  const quizzes = await db.quiz.findMany({
    include: {
      questions: {
        orderBy: { sortOrder: "asc" },
        include: { translations: { include: { audioAsset: URL_ONLY } } },
      },
    },
  });
  const lessons = await db.lesson.findMany({
    include: {
      topic: { select: { slug: true, subject: { select: { slug: true } } } },
      world: { select: { slug: true } },
      translations: { include: { introAudioAsset: URL_ONLY } },
    },
    orderBy: { sortOrder: "asc" },
  });
  const stories = await db.story.findMany({
    include: {
      world: { select: { slug: true } },
      coverAsset: URL_ONLY,
      translations: {
        include: { titleAudioAsset: URL_ONLY, moralAudioAsset: URL_ONLY },
      },
      pages: {
        orderBy: { sortOrder: "asc" },
        include: {
          illustrationAsset: URL_ONLY,
          translations: { include: { narrationAudioAsset: URL_ONLY } },
        },
      },
    },
    orderBy: { slug: "asc" },
  });
  const media = await db.mediaAsset.findMany({
    select: { url: true, kind: true, language: true },
  });
  const answered = await db.quizResponse.findMany({
    distinct: ["questionId"],
    select: { questionId: true },
  });

  return {
    worlds: worlds.map((row) => ({
      ...identity(row),
      key: row.slug,
      fields: {
        slug: row.slug,
        name: row.name,
        palette: row.palette,
        mascot: row.mascotAsset?.url ?? null,
        translations: perLanguage(row.translations, ({ name }) => name),
      },
    })),
    subjects: subjects.map((row) => ({
      ...identity(row),
      key: row.slug,
      fields: subjectFields(row),
    })),
    topics: topics.map((row) => ({
      ...identity(row),
      key: `${row.subject.slug}/${row.slug}`,
      fields: { ...subjectFields(row), subject: row.subject.slug },
    })),
    activities: activities.map((row) => ({
      ...identity({ ...row, updatedBy: null }),
      key: row.id,
      fields: {
        type: row.type,
        definition: row.definition,
        schemaVersion: row.schemaVersion,
        promptAudio: perLanguage(
          row.translations,
          ({ promptAudioAsset }) => promptAudioAsset?.url,
        ),
      },
    })),
    quizzes: quizzes.map((row) => ({
      ...identity({ ...row, updatedBy: null }),
      key: row.id,
      fields: {
        title: row.title,
        questions: row.questions.map((question) => ({
          id: question.id,
          format: question.format,
          definition: question.definition,
          schemaVersion: question.schemaVersion,
          audio: perLanguage(
            question.translations,
            ({ audioAsset }) => audioAsset?.url,
          ),
        })),
      },
    })),
    lessons: lessons.map((row) => ({
      ...identity(row),
      key: `${row.topic.subject.slug}/${row.topic.slug}/${row.slug}`,
      fields: {
        topic: `${row.topic.subject.slug}/${row.topic.slug}`,
        world: row.world.slug,
        slug: row.slug,
        title: row.title,
        sortOrder: row.sortOrder,
        gradeLevels: row.gradeLevels,
        activityId: row.activityId,
        quizId: row.quizId,
        conceptsIntroduced: row.conceptsIntroduced,
        explainer: row.explainer,
        explainerSchemaVersion: row.explainerSchemaVersion,
        translations: perLanguage(row.translations, (one) => ({
          title: one.title,
          introScript: one.introScript,
          introAudio: one.introAudioAsset?.url ?? null,
        })),
      },
    })),
    stories: stories.map((row) => ({
      ...identity({ ...row, updatedBy: null }),
      key: row.slug,
      fields: {
        slug: row.slug,
        title: row.title,
        theme: row.theme,
        world: row.world.slug,
        gradeLevels: row.gradeLevels,
        cover: row.coverAsset?.url ?? null,
        translations: perLanguage(row.translations, (one) => ({
          title: one.title,
          moral: one.moral,
          titleAudio: one.titleAudioAsset?.url ?? null,
          moralAudio: one.moralAudioAsset?.url ?? null,
        })),
        pages: row.pages.map((page) => ({
          picture: page.illustrationAsset?.url ?? null,
          translations: perLanguage(page.translations, (one) => ({
            text: one.text,
            audio: one.narrationAudioAsset?.url ?? null,
            timings: one.narrationTimings,
          })),
        })),
      },
    })),
    media,
    answeredQuestionIds: new Set(answered.map((one) => one.questionId)),
  };
}

function identity(row: {
  id: string;
  status: ContentStatus;
  updatedBy: string | null;
  updatedAt: Date;
}) {
  const { id, status, updatedBy, updatedAt } = row;
  return { id, status, updatedBy, updatedAt };
}

function subjectFields(row: {
  slug: string;
  name: string;
  sortOrder: number;
  gradeLevels: GradeLevel[];
  translations: { language: Language; name: string }[];
}): SubjectFields {
  return {
    slug: row.slug,
    name: row.name,
    sortOrder: row.sortOrder,
    gradeLevels: row.gradeLevels,
    translations: perLanguage(row.translations, ({ name }) => name),
  };
}
