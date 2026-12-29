import { Prisma } from "@kidlearn/db";
import type {
  ContentDeleted,
  DeletableContentResourceName,
  DeleteImpact,
} from "@kidlearn/types";
import { prisma } from "../../../config/prisma.js";
import { ApiError } from "../../../shared/errors/errors.js";
import { withSerializationRetry } from "../../../shared/utils/serializable-retry.js";
import { removeEarnedBadges } from "../../rewards/reward.service.js";

type Tx = Prisma.TransactionClient;

/** Everything one delete removes, beyond the row itself and what the database cascades from it. */
type DeleteScope = {
  topicCount: number;
  /** Lessons inside a subject or topic, or the lesson itself. */
  lessonIds: string[];
  quizIds: string[];
  /** Deleted only if no lesson outside the scope still uses them. */
  activityIds: string[];
  badgeIds: string[];
};

const EMPTY_SCOPE: DeleteScope = {
  topicCount: 0,
  lessonIds: [],
  quizIds: [],
  activityIds: [],
  badgeIds: [],
};

const lessonParts = {
  id: true,
  quizId: true,
  activityId: true,
} satisfies Prisma.LessonSelect;

type LessonParts = Prisma.LessonGetPayload<{ select: typeof lessonParts }>;

function lessonScope(lessons: readonly LessonParts[]): DeleteScope {
  return {
    ...EMPTY_SCOPE,
    lessonIds: lessons.map((lesson) => lesson.id),
    quizIds: lessons.flatMap(({ quizId }) => quizId ?? []),
    activityIds: lessons.flatMap(({ activityId }) => activityId ?? []),
  };
}

function found<TRow>(row: TRow | null, singular: string): TRow {
  if (row === null) throw ApiError.notFound(`No such ${singular}`);
  return row;
}

const READ_SCOPE: Record<
  DeletableContentResourceName,
  (tx: Tx, id: string) => Promise<DeleteScope>
> = {
  subjects: async (tx, id) => {
    const { topics } = found(
      await tx.subject.findUnique({
        where: { id },
        select: { topics: { select: { lessons: { select: lessonParts } } } },
      }),
      "subject",
    );
    return {
      ...lessonScope(topics.flatMap((topic) => topic.lessons)),
      topicCount: topics.length,
    };
  },
  topics: async (tx, id) => {
    const { lessons } = found(
      await tx.topic.findUnique({
        where: { id },
        select: { lessons: { select: lessonParts } },
      }),
      "topic",
    );
    return lessonScope(lessons);
  },
  lessons: async (tx, id) =>
    lessonScope([
      found(
        await tx.lesson.findUnique({ where: { id }, select: lessonParts }),
        "lesson",
      ),
    ]),
  stories: async (tx, id) => {
    found(
      await tx.story.findUnique({ where: { id }, select: { id: true } }),
      "story",
    );
    return EMPTY_SCOPE;
  },
  quizzes: async (tx, id) => {
    found(
      await tx.quiz.findUnique({ where: { id }, select: { id: true } }),
      "quiz",
    );
    return { ...EMPTY_SCOPE, quizIds: [id] };
  },
  activities: async (tx, id) => {
    found(
      await tx.activity.findUnique({ where: { id }, select: { id: true } }),
      "activity",
    );
    return EMPTY_SCOPE;
  },
  badges: async (tx, id) => {
    found(
      await tx.badge.findUnique({ where: { id }, select: { id: true } }),
      "badge",
    );
    return { ...EMPTY_SCOPE, badgeIds: [id] };
  },
};

const DELETE_ROW: Record<
  DeletableContentResourceName,
  (tx: Tx, id: string) => Promise<unknown>
> = {
  subjects: (tx, id) => tx.subject.delete({ where: { id } }),
  topics: (tx, id) => tx.topic.delete({ where: { id } }),
  lessons: (tx, id) => tx.lesson.delete({ where: { id } }),
  stories: (tx, id) => tx.story.delete({ where: { id } }),
  quizzes: (tx, id) => tx.quiz.delete({ where: { id } }),
  activities: (tx, id) => tx.activity.delete({ where: { id } }),
  badges: (tx, id) => tx.badge.delete({ where: { id } }),
};

/** The child-owned rows that go: progress, answers, and an earned badge. Stars and coins are never among them. */
function childRows(scope: DeleteScope) {
  return {
    progress: { lessonId: { in: scope.lessonIds } },
    answers: { question: { quizId: { in: scope.quizIds } } },
    earnedBadges: { badgeId: { in: scope.badgeIds } },
  };
}

export async function readDeleteImpact(
  resource: DeletableContentResourceName,
  id: string,
): Promise<DeleteImpact> {
  const scope = await READ_SCOPE[resource](prisma, id);
  const where = childRows(scope);
  const onePerChild = {
    distinct: ["childId" as const],
    select: { childId: true },
  };

  const rows = await Promise.all([
    prisma.lessonProgress.findMany({ where: where.progress, ...onePerChild }),
    prisma.quizResponse.findMany({ where: where.answers, ...onePerChild }),
    prisma.rewardLedger.findMany({
      where: where.earnedBadges,
      ...onePerChild,
    }),
  ]);

  return {
    topicCount: scope.topicCount,
    lessonCount: resource === "lessons" ? 0 : scope.lessonIds.length,
    childCount: new Set(rows.flat().map((row) => row.childId)).size,
  };
}

export async function deleteContent(
  resource: DeletableContentResourceName,
  id: string,
): Promise<ContentDeleted> {
  await withSerializationRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const scope = await READ_SCOPE[resource](tx, id);
        const where = childRows(scope);

        // `LessonProgress` and `QuizResponse` restrict the delete, so they go first.
        await tx.quizResponse.deleteMany({ where: where.answers });
        await tx.lessonProgress.deleteMany({ where: where.progress });
        await removeEarnedBadges(tx, scope.badgeIds);

        await DELETE_ROW[resource](tx, id);

        // No CMS screen lists quizzes or activities, so one left behind by its lesson could never be reached again.
        await tx.quiz.deleteMany({ where: { id: { in: scope.quizIds } } });
        await tx.activity.deleteMany({
          where: { id: { in: scope.activityIds }, lessons: { none: {} } },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ),
  );

  return { id };
}
