import type { ChildProfile, Lesson } from "@kidlearn/db";
import {
  type LessonThumbnail,
  type Locale,
  pickLocale,
  toLocaleMap,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import {
  publishedForChild,
  visibleLessonWhere,
} from "../../shared/utils/published-for-child.js";
import {
  SUBJECT_LESSON_ORDER,
  SUBJECT_ORDER,
  SUBJECT_SUMMARY_INCLUDE,
  type SubjectSummary,
  toLessonThumbnail,
  toSubjectSummary,
} from "./content.service.js";

export type HomeSubject = SubjectSummary & {
  lessonsTotal: number;
  lessonsDone: number;
};

export type NextLesson = {
  id: string;
  title: string;
  subjectId: string;
  completed: boolean;
  thumbnail: LessonThumbnail | null;
  thumbnailEmoji: string | null;
};

export type StudentHome = {
  subjects: HomeSubject[];
  nextLesson: NextLesson | null;
  hasStories: boolean;
};

type LessonRow = Pick<Lesson, "id" | "title"> & {
  topic: { subjectId: string };
  translations: { language: Locale; title: string }[];
  progress: { completedAt: Date | null; updatedAt: Date }[];
};

/**
 * The first unfinished lesson of the subject this child touched last, then of the other subjects in the order the home
 * screen shows them. With nothing left, the lesson played longest ago: a replay moves `updatedAt` but never
 * `completedAt`, so going by the latter would offer the same lesson for ever.
 * `lessons` must arrive in `SUBJECT_LESSON_ORDER`, so home and the subject page point at the same one.
 */
export function pickNextLesson<T extends LessonRow>(
  lessons: T[],
  subjectOrder: string[],
): T | undefined {
  const lastTouched = (subjectId: string) =>
    Math.max(
      0,
      ...lessons
        .filter((lesson) => lesson.topic.subjectId === subjectId)
        .flatMap(({ progress }) => progress.map((p) => p.updatedAt.getTime())),
    );
  // The sort is stable, so subjects never touched keep the screen's order.
  const byRecency = [...subjectOrder].sort(
    (a, b) => lastTouched(b) - lastTouched(a),
  );

  for (const subjectId of byRecency) {
    const unfinished = lessons.find(
      (lesson) => lesson.topic.subjectId === subjectId && !isFinished(lesson),
    );
    if (unfinished) return unfinished;
  }

  const playedAt = ({ progress }: T) => progress[0]?.updatedAt.getTime() ?? 0;
  return [...lessons].sort((a, b) => playedAt(a) - playedAt(b))[0];
}

function isFinished({ progress }: LessonRow): boolean {
  return progress.some(({ completedAt }) => completedAt !== null);
}

export async function getHomeForChild(
  child: ChildProfile,
): Promise<StudentHome> {
  const language = child.preferredLanguage;
  const [subjects, lessons, story] = await Promise.all([
    prisma.subject.findMany({
      where: publishedForChild(child),
      orderBy: SUBJECT_ORDER,
      include: SUBJECT_SUMMARY_INCLUDE,
    }),
    prisma.lesson.findMany({
      where: visibleLessonWhere(child),
      orderBy: SUBJECT_LESSON_ORDER,
      select: {
        id: true,
        title: true,
        topic: { select: { subjectId: true } },
        translations: { select: { language: true, title: true } },
        progress: {
          where: { childId: child.id },
          select: { completedAt: true, updatedAt: true },
        },
      },
    }),
    prisma.story.findFirst({
      where: publishedForChild(child),
      select: { id: true },
    }),
  ]);

  const next = pickNextLesson(
    lessons,
    subjects.map(({ id }) => id),
  );
  // Read for the one lesson that shows a picture; a class's worth of explainers is too much to load for this.
  const pictured =
    next &&
    (await prisma.lesson.findFirst({
      where: { id: next.id, ...visibleLessonWhere(child) },
      select: { explainer: true },
    }));

  return {
    subjects: subjects.map((subject) => {
      const own = lessons.filter(
        (lesson) => lesson.topic.subjectId === subject.id,
      );
      return {
        ...toSubjectSummary(subject, language),
        lessonsTotal: own.length,
        lessonsDone: own.filter(isFinished).length,
      };
    }),
    nextLesson: next
      ? {
          id: next.id,
          title:
            pickLocale(
              toLocaleMap(next.translations, (row) => row.title),
              language,
            ).value ?? next.title,
          subjectId: next.topic.subjectId,
          completed: isFinished(next),
          ...toLessonThumbnail(pictured?.explainer ?? null),
        }
      : null,
    hasStories: story !== null,
  };
}
