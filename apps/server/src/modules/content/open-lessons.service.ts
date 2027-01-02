import type { GradeLevel } from "@kidlearn/db";
import {
  GRADE_LEVELS,
  type Locale,
  lowestGrade,
  type OpenLessonClassResponse,
  type OpenLessonResponse,
  pickLocale,
  planServedMix,
  seedFrom,
  toLocaleMap,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import { ApiError } from "../../shared/errors/errors.js";
import {
  publishedForChild,
  visibleLessonWhere,
} from "../../shared/utils/published-for-child.js";
import {
  type ContentLogger,
  findLessonRow,
  type LessonDetail,
  SUBJECT_LESSON_ORDER,
  SUBJECT_ORDER,
  SUBJECT_SUMMARY_INCLUDE,
  toLessonDetail,
  toLessonThumbnail,
  toSubjectSummary,
} from "./content.service.js";

/** How many lessons of each class and subject anyone may play without an account (FR-SITE-06). */
export const OPEN_LESSONS_PER_SUBJECT = 2;

/** A class's open lessons by subject id, in the subject page's order. The one rule the list and the lesson both read. */
async function openLessonIds(
  gradeLevel: GradeLevel,
  subjectId?: string,
): Promise<Map<string, string[]>> {
  const visible = visibleLessonWhere({ gradeLevel });
  const lessons = await prisma.lesson.findMany({
    where: {
      ...visible,
      topic: { is: { ...visible.topic.is, ...(subjectId && { subjectId }) } },
    },
    orderBy: SUBJECT_LESSON_ORDER,
    select: { id: true, topic: { select: { subjectId: true } } },
  });

  const bySubject = new Map<string, string[]>();
  for (const { id, topic } of lessons) {
    const ids = bySubject.get(topic.subjectId) ?? [];
    if (ids.length < OPEN_LESSONS_PER_SUBJECT) ids.push(id);
    bySubject.set(topic.subjectId, ids);
  }
  return bySubject;
}

export async function listOpenLessons(
  language: Locale,
): Promise<OpenLessonClassResponse[]> {
  const classes = await Promise.all(
    GRADE_LEVELS.map(async (gradeLevel) => ({
      gradeLevel,
      idsBySubject: await openLessonIds(gradeLevel),
      subjects: await prisma.subject.findMany({
        where: publishedForChild({ gradeLevel }),
        orderBy: SUBJECT_ORDER,
        include: SUBJECT_SUMMARY_INCLUDE,
      }),
    })),
  );

  // Read apart from the ids: an explainer is a large payload, and only the open lessons need theirs.
  const rows = await prisma.lesson.findMany({
    where: {
      id: {
        in: classes.flatMap(({ idsBySubject }) =>
          [...idsBySubject.values()].flat(),
        ),
      },
    },
    select: {
      id: true,
      title: true,
      explainer: true,
      translations: { select: { language: true, title: true } },
    },
  });
  const lessons = new Map<string, OpenLessonResponse>(
    rows.map((row) => [
      row.id,
      {
        id: row.id,
        title:
          pickLocale(
            toLocaleMap(row.translations, ({ title }) => title),
            language,
          ).value ?? row.title,
        ...toLessonThumbnail(row.explainer),
      },
    ]),
  );

  return classes.map(({ gradeLevel, idsBySubject, subjects }) => ({
    gradeLevel,
    subjects: subjects.map((subject) => ({
      ...toSubjectSummary(subject, language),
      lessons: (idsBySubject.get(subject.id) ?? []).flatMap(
        (id) => lessons.get(id) ?? [],
      ),
    })),
  }));
}

const LIST_TTL_MS = 60_000;

const cachedLists = new Map<
  Locale,
  { expiresAt: number; classes: Promise<OpenLessonClassResponse[]> }
>();

/**
 * `listOpenLessons`, read at most once a minute per language. The list is public and the same for everyone, and a busy
 * post must not take the database connections children's progress is saved with. The promise is what is kept, so a burst
 * shares one read. Opening a lesson is never cached: an unpublished one is refused at once.
 */
export function cachedOpenLessons(
  language: Locale,
): Promise<OpenLessonClassResponse[]> {
  const cached = cachedLists.get(language);
  if (cached !== undefined && cached.expiresAt > Date.now()) {
    return cached.classes;
  }

  const classes = listOpenLessons(language);
  const entry = { expiresAt: Date.now() + LIST_TTL_MS, classes };
  cachedLists.set(language, entry);
  classes.catch(() => {
    if (cachedLists.get(language) === entry) cachedLists.delete(language);
  });
  return classes;
}

export async function getOpenLesson(
  lessonId: string,
  language: Locale,
  log: ContentLogger,
): Promise<LessonDetail> {
  const lesson = await findLessonRow({ id: lessonId });
  if (!lesson || !(await isOpen(lesson))) {
    throw ApiError.notFound("Lesson not found");
  }

  const detail = toLessonDetail(lesson, language, log, { isPreview: false });
  if (detail.quiz === null) return detail;

  // What a child new to the subject is served, but computed rather than stored: there is no child to store it for.
  const { quiz } = detail;
  const { questionIds } = planServedMix({
    pool: quiz.questions.map(({ id, sortOrder, definition }) => ({
      id,
      sortOrder,
      difficulty: definition.difficulty,
    })),
    accuracy: 0,
    responses: 0,
    grade: lowestGrade(lesson.gradeLevels, "CLASS_1"),
    seed: seedFrom(quiz.id),
  });
  const byId = new Map(quiz.questions.map((entry) => [entry.id, entry]));
  return {
    ...detail,
    quiz: {
      ...quiz,
      questions: questionIds.flatMap((id) => byId.get(id) ?? []),
    },
  };
}

async function isOpen(lesson: {
  id: string;
  gradeLevels: GradeLevel[];
  topic: { subjectId: string };
}): Promise<boolean> {
  const { subjectId } = lesson.topic;
  const perClass = await Promise.all(
    lesson.gradeLevels.map((gradeLevel) =>
      openLessonIds(gradeLevel, subjectId),
    ),
  );
  return perClass.some((ids) => ids.get(subjectId)?.includes(lesson.id));
}
