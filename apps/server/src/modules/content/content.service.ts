import type {
  ChildProfile,
  ContentStatus,
  MediaAsset,
  Prisma,
} from "@kidlearn/db";
import {
  type ActivityDefinition,
  type Explainer,
  type LessonAssetFallbacks,
  type LessonThumbnail,
  type Locale,
  type LocalePick,
  pickLocale,
  type QuizQuestionDefinition,
  readActivityDefinition,
  readExplainer,
  readQuizQuestion,
  readSubjectIcon,
  type SubjectIcon,
  toLocaleMap,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import { ApiError } from "../../shared/errors/errors.js";
import {
  isPublished,
  publishedForChild,
  visibleLessonWhere,
} from "../../shared/utils/published-for-child.js";
import { serveQuizQuestions } from "./quiz-serving.service.js";

// Structural, so the service is callable without an HTTP request.
export type ContentLogger = {
  error: (context: Record<string, unknown>, message: string) => void;
  warn: (context: Record<string, unknown>, message: string) => void;
};

export type MediaSummary = {
  id: string;
  url: string;
  kind: MediaAsset["kind"];
};

export type SubjectSummary = {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  palette: Record<string, string>;
  icon: SubjectIcon;
  mascot: MediaSummary | null;
};

export type TopicSummary = {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
};

export type LessonListItem = {
  id: string;
  slug: string;
  title: string;
  sortOrder: number;
  /**
   * Reserved, always `null`: `thumbnailUrl`, `durationEstimateSec` (no such
   * `Lesson` columns), `nameAudioUrl` (awaits the voice pipeline) and `progress`
   * (owned by `GET /api/progress/lessons/:id`, so tile and resume point cannot disagree).
   */
  thumbnailUrl: string | null;
  durationEstimateSec: number | null;
  nameAudioUrl: string | null;
  progress: null;
};

export type SubjectLesson = LessonListItem & {
  completed: boolean;
  thumbnail: LessonThumbnail | null;
};

export type SubjectTopicLessons = TopicSummary & { lessons: SubjectLesson[] };

export type SubjectLessons = {
  subject: SubjectSummary;
  topics: SubjectTopicLessons[];
};

export type LessonDetail = {
  id: string;
  slug: string;
  title: string;
  subject: SubjectSummary;
  locale: Locale;
  introScript: string | null;
  introAudioUrl: string | null;
  assetFallbacks: LessonAssetFallbacks;
  explainer: Explainer | null;
  activity: {
    id: string;
    type: string;
    schemaVersion: number;
    definition: ActivityDefinition;
  } | null;
  quiz: {
    id: string;
    title: string | null;
    questions: Array<{
      id: string;
      format: string;
      schemaVersion: number;
      sortOrder: number;
      definition: QuizQuestionDefinition;
    }>;
  } | null;
  progress: null;
};

function isSubstituted(pick: LocalePick<string>, requested: Locale): boolean {
  return pick.value !== null && pick.locale !== requested;
}

function discriminatorAgrees(
  discriminator: { column: string; payload: string },
  ids: Record<string, string>,
  label: string,
  log: ContentLogger,
): boolean {
  if (discriminator.column === discriminator.payload) return true;

  log.error(
    { ...ids, column: discriminator.column, payload: discriminator.payload },
    `published ${label} column disagrees with its definition type — omitting it`,
  );
  return false;
}

function pickName(
  translations: readonly { language: Locale; name: string }[] | undefined,
  fallbackLabel: string,
  language: Locale,
): string {
  return (
    pickLocale(
      toLocaleMap(translations, (row) => row.name),
      language,
    ).value ?? fallbackLabel
  );
}

function toMediaSummary(asset: MediaAsset | null): MediaSummary | null {
  return asset ? { id: asset.id, url: asset.url, kind: asset.kind } : null;
}

// Narrowed by conversion, not an `as` cast, because `Subject.palette` is free-form
// JSONB: a non-string entry is dropped and the card falls back to the theme's
// surface instead of emitting `linear-gradient(undefined, …)`.
function toPalette(value: Prisma.JsonValue): Record<string, string> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  const palette: Record<string, string> = {};
  for (const [token, colour] of Object.entries(value)) {
    if (typeof colour === "string") palette[token] = colour;
  }
  return palette;
}

/** The relations `toSubjectSummary` reads. */
export const SUBJECT_SUMMARY_INCLUDE = {
  mascotAsset: true,
  translations: true,
} satisfies Prisma.SubjectInclude;

export function toSubjectSummary(
  subject: {
    id: string;
    slug: string;
    name: string;
    sortOrder: number;
    palette: Prisma.JsonValue;
    icon: string;
    mascotAsset: MediaAsset | null;
    translations?: { language: Locale; name: string }[];
  },
  language: Locale,
): SubjectSummary {
  return {
    id: subject.id,
    slug: subject.slug,
    name: pickName(subject.translations, subject.name, language),
    sortOrder: subject.sortOrder,
    palette: toPalette(subject.palette),
    icon: readSubjectIcon(subject.icon),
    mascot: toMediaSummary(subject.mascotAsset),
  };
}

export const SUBJECT_ORDER = [
  { sortOrder: "asc" },
  { id: "asc" },
] satisfies Prisma.SubjectOrderByWithRelationInput[];

// The `topics.some.lessons.some` check keeps a dead tile off the home screen when every lesson is still draft.
export async function listSubjectsForChild(
  child: ChildProfile,
): Promise<SubjectSummary[]> {
  const visible = publishedForChild(child);
  const subjects = await prisma.subject.findMany({
    where: {
      ...visible,
      topics: { some: { ...visible, lessons: { some: visible } } },
    },
    orderBy: SUBJECT_ORDER,
    include: SUBJECT_SUMMARY_INCLUDE,
  });

  return subjects.map((subject) =>
    toSubjectSummary(subject, child.preferredLanguage),
  );
}

export async function listTopicsForChild(
  child: ChildProfile,
  subjectId: string,
): Promise<TopicSummary[]> {
  const visible = publishedForChild(child);

  // Resolved separately so an unknown *or* invisible subject 404s instead of returning an empty list.
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, ...visible },
    select: { id: true },
  });
  if (!subject) {
    throw ApiError.notFound("Subject not found");
  }

  const topics = await prisma.topic.findMany({
    where: { subjectId: subject.id, ...visible, lessons: { some: visible } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { translations: true },
  });

  return topics.map((topic) => toTopicSummary(topic, child.preferredLanguage));
}

function toTopicSummary(
  topic: {
    id: string;
    slug: string;
    name: string;
    sortOrder: number;
    translations?: { language: Locale; name: string }[];
  },
  language: Locale,
): TopicSummary {
  return {
    id: topic.id,
    slug: topic.slug,
    name: pickName(topic.translations, topic.name, language),
    sortOrder: topic.sortOrder,
  };
}

function toLessonListItem(
  lesson: {
    id: string;
    slug: string;
    title: string;
    sortOrder: number;
    translations?: { language: Locale; title: string }[];
  },
  language: Locale,
): LessonListItem {
  return {
    id: lesson.id,
    slug: lesson.slug,
    title:
      pickLocale(
        toLocaleMap(lesson.translations, (row) => row.title),
        language,
      ).value ?? lesson.title,
    sortOrder: lesson.sortOrder,
    thumbnailUrl: null,
    durationEstimateSec: null,
    nameAudioUrl: null,
    progress: null,
  };
}

// An unreadable explainer is logged when the lesson itself is opened; the list only goes without the picture.
export function toLessonThumbnail(
  storedExplainer: Prisma.JsonValue,
): LessonThumbnail | null {
  if (storedExplainer === null) return null;
  const parsed = readExplainer(storedExplainer);
  if (!parsed.success) return null;

  for (const { diagram, image } of parsed.data.cards) {
    // Callouts and their label list are unreadable at tile size, so only the picture beneath them is sent.
    if (diagram?.kind === "labelled-image") {
      return { kind: "image", image: diagram.image };
    }
    if (diagram) return { kind: "diagram", diagram };
    if (image) return { kind: "image", image };
  }
  return null;
}

export async function listLessonsForChild(
  child: ChildProfile,
  topicId: string,
): Promise<LessonListItem[]> {
  const visible = publishedForChild(child);

  const topic = await prisma.topic.findFirst({
    where: { id: topicId, ...visible },
    select: { id: true },
  });
  if (!topic) {
    throw ApiError.notFound("Topic not found");
  }

  const lessons = await prisma.lesson.findMany({
    // Same `visibleLessonWhere` as the detail endpoint, so a lesson it 404s never appears as a tile that opens onto nothing.
    where: { topicId: topic.id, ...visibleLessonWhere(child) },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { translations: { select: { language: true, title: true } } },
  });

  return lessons.map((lesson) =>
    toLessonListItem(lesson, child.preferredLanguage),
  );
}

/** Shared with the home screen, so the next lesson it names is the one the subject page marks. */
export const SUBJECT_LESSON_ORDER = [
  { topic: { sortOrder: "asc" } },
  { topic: { id: "asc" } },
  { sortOrder: "asc" },
  { id: "asc" },
] satisfies Prisma.LessonOrderByWithRelationInput[];

export async function listSubjectLessonsForChild(
  child: ChildProfile,
  subjectId: string,
): Promise<SubjectLessons> {
  // Resolved separately so an unknown *or* invisible subject 404s, as in `listTopicsForChild`.
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, ...publishedForChild(child) },
    include: SUBJECT_SUMMARY_INCLUDE,
  });
  if (!subject) {
    throw ApiError.notFound("Subject not found");
  }

  const visible = visibleLessonWhere(child);
  const lessons = await prisma.lesson.findMany({
    where: {
      ...visible,
      topic: { is: { ...visible.topic.is, subjectId: subject.id } },
    },
    orderBy: SUBJECT_LESSON_ORDER,
    include: {
      topic: { include: { translations: true } },
      translations: { select: { language: true, title: true } },
      progress: {
        where: { childId: child.id, completedAt: { not: null } },
        select: { id: true },
      },
    },
  });

  // Insertion order is already topic-then-lesson from the `orderBy`; a Map avoids
  // a query per topic and keeps equal-`sortOrder` topics stable.
  const byTopic = new Map<string, SubjectTopicLessons>();
  for (const lesson of lessons) {
    let group = byTopic.get(lesson.topicId);
    if (group === undefined) {
      group = {
        ...toTopicSummary(lesson.topic, child.preferredLanguage),
        lessons: [],
      };
      byTopic.set(lesson.topicId, group);
    }
    group.lessons.push({
      ...toLessonListItem(lesson, child.preferredLanguage),
      completed: lesson.progress.length > 0,
      thumbnail: toLessonThumbnail(lesson.explainer),
    });
  }

  return {
    subject: toSubjectSummary(subject, child.preferredLanguage),
    topics: [...byTopic.values()],
  };
}

export async function getLessonForChild(
  child: ChildProfile,
  lessonId: string,
  log: ContentLogger,
): Promise<LessonDetail> {
  const lesson = await findLessonRow({
    id: lessonId,
    ...visibleLessonWhere(child),
  });
  if (!lesson) {
    throw ApiError.notFound("Lesson not found");
  }
  const detail = toLessonDetail(lesson, child.preferredLanguage, log, {
    isPreview: false,
  });
  if (detail.quiz === null) return detail;

  // A child is served a mix from the pool (spec 48); the preview below shows a reviewer all of it.
  const questions = await serveQuizQuestions(
    child,
    {
      quizId: detail.quiz.id,
      subjectId: lesson.topic.subjectId,
      gradeLevels: lesson.gradeLevels,
    },
    detail.quiz.questions,
  );
  return { ...detail, quiz: { ...detail.quiz, questions } };
}

// No status gate at all: the admin preview (FR-CMS-04).
export async function getLessonForPreview(
  lessonId: string,
  language: Locale,
  log: ContentLogger,
): Promise<LessonDetail> {
  const lesson = await findLessonRow({ id: lessonId });
  if (!lesson) {
    throw ApiError.notFound("Lesson not found");
  }
  return toLessonDetail(lesson, language, log, { isPreview: true });
}

// The one lesson read both callers share, so they cannot drift on which relations are built; only the `where` differs.
function findLessonRow(where: Prisma.LessonWhereInput) {
  return prisma.lesson.findFirst({
    where,
    include: {
      topic: {
        select: {
          subjectId: true,
          subject: { include: SUBJECT_SUMMARY_INCLUDE },
        },
      },
      translations: {
        include: { introAudioAsset: true },
      },
      activity: true,
      quiz: { include: { questions: { orderBy: { sortOrder: "asc" } } } },
    },
  });
}

type LessonRow = NonNullable<Awaited<ReturnType<typeof findLessonRow>>>;

function toLessonDetail(
  lesson: LessonRow,
  language: Locale,
  log: ContentLogger,
  options: { isPreview: boolean },
): LessonDetail {
  const isVisible = (row: { status: ContentStatus } | null): boolean =>
    options.isPreview || isPublished(row);

  const title = pickLocale(
    toLocaleMap(lesson.translations, (row) => row.title),
    language,
  );
  const intro = pickLocale(
    toLocaleMap(lesson.translations, (row) => row.introScript),
    language,
  );
  const introAudio = pickLocale(
    toLocaleMap(lesson.translations, (row) => row.introAudioAsset?.url),
    language,
  );

  // An unpublished activity or quiz is omitted, not served and not fatal; the
  // pairing is an authoring mistake, so it is logged with both ids.
  if (lesson.activity && !isVisible(lesson.activity)) {
    log.warn(
      { lessonId: lesson.id, activityId: lesson.activity.id },
      "published lesson references an unpublished activity — omitting it",
    );
  }
  if (lesson.quiz && !isVisible(lesson.quiz)) {
    log.warn(
      { lessonId: lesson.id, quizId: lesson.quiz.id },
      "published lesson references an unpublished quiz — omitting it",
    );
  }

  // A payload that fails to parse or disagrees with its column is one step's
  // content bug: log and omit it so the rest still plays (a 500 would block the
  // lesson). Served is the *read* payload (migrated, unknown keys dropped) so a
  // row a newer deploy wrote still plays after a rollback.
  let activity: LessonDetail["activity"] = null;
  if (lesson.activity && isVisible(lesson.activity)) {
    const parsed = readActivityDefinition(lesson.activity.definition);
    if (!parsed.success) {
      log.error(
        { activityId: lesson.activity.id, issues: parsed.error.issues },
        "corrupt published activity definition — omitting it",
      );
    } else if (
      discriminatorAgrees(
        { column: lesson.activity.type, payload: parsed.data.type },
        { activityId: lesson.activity.id },
        "activity",
        log,
      )
    ) {
      activity = {
        id: lesson.activity.id,
        type: lesson.activity.type,
        schemaVersion: parsed.data.schemaVersion,
        definition: parsed.data,
      };
    }
  }

  // No explainer is a normal state for a lesson published before spec 44; the player completes an
  // empty Explain step at once.
  let explainer: Explainer | null = null;
  if (lesson.explainer !== null) {
    const parsed = readExplainer(lesson.explainer);
    if (parsed.success) {
      explainer = parsed.data;
    } else {
      log.error(
        { lessonId: lesson.id, issues: parsed.error.issues },
        "corrupt lesson explainer — omitting it",
      );
    }
  }

  let quiz: LessonDetail["quiz"] = null;
  if (lesson.quiz && isVisible(lesson.quiz)) {
    const questions = [];
    for (const question of lesson.quiz.questions) {
      const parsed = readQuizQuestion(question.definition);
      if (!parsed.success) {
        log.error(
          { questionId: question.id, issues: parsed.error.issues },
          "corrupt published quiz question definition — omitting it",
        );
        continue;
      }
      if (
        !discriminatorAgrees(
          { column: question.format, payload: parsed.data.type },
          { questionId: question.id },
          "quiz question",
          log,
        )
      ) {
        continue;
      }
      questions.push({
        id: question.id,
        format: question.format,
        schemaVersion: parsed.data.schemaVersion,
        sortOrder: question.sortOrder,
        definition: parsed.data,
      });
    }
    // A quiz with every question omitted is no quiz: the player skips a null one, where an empty one would congratulate for nothing.
    if (questions.length > 0) {
      quiz = { id: lesson.quiz.id, title: lesson.quiz.title, questions };
    }
  }

  return {
    id: lesson.id,
    slug: lesson.slug,
    title: title.value ?? lesson.title,
    subject: toSubjectSummary(lesson.topic.subject, language),
    locale: intro.locale,
    introScript: intro.value,
    introAudioUrl: introAudio.value,
    assetFallbacks: {
      introAudioUrl: isSubstituted(introAudio, language),
    },
    explainer,
    activity,
    quiz,
    progress: null,
  };
}
