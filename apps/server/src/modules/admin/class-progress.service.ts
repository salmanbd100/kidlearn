import type { GradeLevel } from "@kidlearn/db";
import {
  type ClassProgress,
  type ClassProgressReport,
  type ClassSubjectProgress,
  GRADE_LEVELS,
  MIN_CHILDREN_FOR_CLASS_PROGRESS,
  toLocaleMap,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import { visibleLessonWhere } from "../../shared/utils/published-for-child.js";

/** Progress per class and subject (FR-CMS-07). Totals only: no child id leaves this service (NFR-SAFE-02). */
export async function getClassProgressReport(
  now = new Date(),
): Promise<ClassProgressReport> {
  const counts = await prisma.childProfile.groupBy({
    by: ["gradeLevel"],
    _count: { _all: true },
  });
  const childrenIn = new Map(
    counts.map((row) => [row.gradeLevel, row._count._all]),
  );

  const classes = await Promise.all(
    GRADE_LEVELS.map((gradeLevel) =>
      getClassProgress(gradeLevel, childrenIn.get(gradeLevel) ?? 0),
    ),
  );

  return { classes, generatedAt: now.toISOString() };
}

async function getClassProgress(
  gradeLevel: GradeLevel,
  children: number,
): Promise<ClassProgress> {
  // An empty class has nobody to protect, and still shows which subjects it would have.
  if (children > 0 && children < MIN_CHILDREN_FOR_CLASS_PROGRESS) {
    return { gradeLevel, children, isWithheld: true, subjects: [] };
  }

  const visibleLesson = visibleLessonWhere({ gradeLevel });

  const [lessons, progress] = await Promise.all([
    prisma.lesson.findMany({
      where: visibleLesson,
      select: {
        id: true,
        topic: {
          select: {
            subject: {
              select: {
                id: true,
                slug: true,
                name: true,
                sortOrder: true,
                translations: { select: { language: true, name: true } },
              },
            },
          },
        },
      },
    }),
    // Grouped by lesson, so the rows are bounded by the curriculum and not by the number of children.
    prisma.lessonProgress.groupBy({
      by: ["lessonId"],
      where: { child: { is: { gradeLevel } }, lesson: { is: visibleLesson } },
      _count: { completedAt: true, score: true },
      _sum: { score: true },
    }),
  ]);

  const progressOf = new Map(progress.map((row) => [row.lessonId, row]));
  const tallies = new Map<
    string,
    {
      subject: (typeof lessons)[number]["topic"]["subject"];
      lessons: number;
      completed: number;
      scored: number;
      scoreSum: number;
    }
  >();

  for (const { id, topic } of lessons) {
    const tally = tallies.get(topic.subject.id) ?? {
      subject: topic.subject,
      lessons: 0,
      completed: 0,
      scored: 0,
      scoreSum: 0,
    };
    const row = progressOf.get(id);
    tally.lessons += 1;
    tally.completed += row?._count.completedAt ?? 0;
    tally.scored += row?._count.score ?? 0;
    tally.scoreSum += row?._sum.score ?? 0;
    tallies.set(topic.subject.id, tally);
  }

  const ordered = [...tallies.values()].sort(
    (a, b) =>
      a.subject.sortOrder - b.subject.sortOrder ||
      a.subject.slug.localeCompare(b.subject.slug),
  );

  const subjects = await Promise.all(
    ordered.map(async (tally): Promise<ClassSubjectProgress> => {
      const { subject } = tally;
      const name = toLocaleMap(subject.translations, (row) => row.name);
      return {
        subjectId: subject.id,
        slug: subject.slug,
        name: { en: name.en ?? subject.name, bn: name.bn ?? null },
        lessons: tally.lessons,
        // Distinct children cannot be summed from the per-lesson rows: one child starts many lessons.
        childrenStarted: await prisma.childProfile.count({
          where: {
            gradeLevel,
            lessonProgress: {
              some: {
                lesson: {
                  is: {
                    AND: [visibleLesson, { topic: { subjectId: subject.id } }],
                  },
                },
              },
            },
          },
        }),
        lessonsCompleted: tally.completed,
        percent:
          children === 0
            ? null
            : Math.round((100 * tally.completed) / (children * tally.lessons)),
        averageScore:
          tally.scored === 0 ? null : Math.round(tally.scoreSum / tally.scored),
      };
    }),
  );

  return { gradeLevel, children, isWithheld: false, subjects };
}
