import { type ChildProfile, Prisma, type RewardType } from "@kidlearn/db";
import {
  type CompletionStreakResponse,
  evaluateAnswer,
  type NewBadgeResponse,
  type NewCharacterResponse,
  QuizAnswerValueSchema,
  readQuizQuestion,
  type StoryCompletionResponse,
} from "@kidlearn/types";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { localDateIn } from "../../shared/utils/local-date.js";
import { isPublished } from "../../shared/utils/published-for-child.js";
import { withSerializationRetry } from "../../shared/utils/serializable-retry.js";
import {
  charactersUnlockedAt,
  findNewlyEarnedBadges,
  unlockCharacters,
} from "./achievement.service.js";
import {
  liveStreakLength,
  milestoneAt,
  updateStreakForActivity,
} from "./streak.service.js";

/** Fixed constants deliberately: a tunable knob shipped before anything can turn it ends up configurable in three places and authoritative in none. */
export const REWARD_RULES = {
  lessonCompletionStars: 2,
  quizCompletionStars: 1,
  coinsPerCorrectAnswer: 2,
  /** Right on the second go with no hint opened — what using a hint costs (FR-QUIZ-09, spec 48 D5). */
  coinsForUnaidedSecondAttempt: 1,
  firstActivityOfDayCoins: 5,
  /** Smaller than a lesson (FR-STORY-07): a reward that competes with a lesson would make page-turning the cheaper way to earn. */
  storyCompletionStars: 1,
  storyCompletionCoins: 5,
} as const;

/** `sourceType` is free text on the row; this union keeps its values a closed set. */
export type GrantSource =
  | "lesson_completion"
  | "quiz_completion"
  | "quiz_correct_answers"
  | "daily_activity"
  | "badge_unlock"
  /** A child finishing a story (FR-STORY-07); read by `achievementService` and `storyService`, so it belongs in the union rather than as literals in three files. */
  | "story_completion";

export const STORY_COMPLETION: GrantSource = "story_completion";

export interface GrantSpec {
  rewardType: Extract<RewardType, "star" | "coin">;
  amount: number;
  sourceType: GrantSource;
  /** Always set: Postgres treats NULL as distinct in a unique index, so a grant without one escapes the idempotency guard. */
  sourceId: string;
}

export interface GrantInput {
  lessonId: string;
  /** The lesson's quiz has at least one response row for this child. */
  quizAttempted: boolean;
  /** `coinsForResponse` summed over each question's *latest* response. Server-derived, never sent. */
  quizCoins: number;
  firstActivityOfDay: boolean;
  /** `yyyy-MM-dd` in `APP_TIMEZONE`. The daily grant's `sourceId`. */
  localDate: string;
}

export function computeLessonGrants(input: GrantInput): GrantSpec[] {
  const specs: GrantSpec[] = [
    {
      rewardType: "star",
      amount: REWARD_RULES.lessonCompletionStars,
      sourceType: "lesson_completion",
      sourceId: input.lessonId,
    },
  ];

  // Finishing the quiz, not passing it: there is no pass, so this star is for turning up.
  if (input.quizAttempted) {
    specs.push({
      rewardType: "star",
      amount: REWARD_RULES.quizCompletionStars,
      sourceType: "quiz_completion",
      sourceId: input.lessonId,
    });
  }

  // One row for the whole quiz so the grant has a stable `sourceId`. A better replay earns nothing extra:
  // paying the difference would make a balance reward repetition.
  if (input.quizCoins > 0) {
    specs.push({
      rewardType: "coin",
      amount: input.quizCoins,
      sourceType: "quiz_correct_answers",
      sourceId: input.lessonId,
    });
  }

  // The local date is the idempotency key: "once a day" and "once a lesson" become the same constraint.
  if (input.firstActivityOfDay) {
    specs.push({
      rewardType: "coin",
      amount: REWARD_RULES.firstActivityOfDayCoins,
      sourceType: "daily_activity",
      sourceId: input.localDate,
    });
  }

  return specs;
}

/** The stored facts one answer is paid on. */
export interface AnsweredQuestion {
  definition: unknown;
  answer: unknown;
  isCorrect: boolean;
  attempts: number;
  hintsUsed: number;
}

/**
 * 2 right first time, 1 right second time unaided, else 0 (spec 48 D5). A third guess pays what a hinted answer does, so
 * opening a hint is never worse than guessing. `isCorrect` only ever means "right first time", so a second go is evaluated here.
 */
export function coinsForResponse(response: AnsweredQuestion): number {
  if (response.isCorrect) return REWARD_RULES.coinsPerCorrectAnswer;
  if (response.attempts !== 2 || response.hintsUsed > 0) return 0;

  const question = readQuizQuestion(response.definition);
  const answer = QuizAnswerValueSchema.safeParse(response.answer);
  return question.success &&
    answer.success &&
    evaluateAnswer(question.data, answer.data)
    ? REWARD_RULES.coinsForUnaidedSecondAttempt
    : 0;
}

export interface RewardTotals {
  stars: number;
  coins: number;
}

export interface CompletionRewards {
  /** Stars actually written by this call. `0` on a replay. */
  starsEarned: number;
  coinsEarned: number;
  /** Badges this call unlocked. Empty on a replay (FR-GAM-04). */
  newBadges: NewBadgeResponse[];
  /** Avatar characters this call unlocked. Empty on a replay (FR-GAM-05). */
  newCharacters: NewCharacterResponse[];
  streak: CompletionStreakResponse;
  totals: RewardTotals;
}

export interface RewardSummary extends RewardTotals {
  badgeCount: number;
  currentStreak: number;
}

function grantKey(spec: {
  rewardType: string;
  sourceType: string;
  sourceId: string | null;
}): string {
  return `${spec.rewardType}|${spec.sourceType}|${spec.sourceId}`;
}

/**
 * Runs first in the grant's own transaction, so the completion and its reward land together or not at all. It writes `grantedAt` to the
 * progress row's `updatedAt`, which is how a repeat finds what that run was given. `false` when the run was already paid.
 */
type RecordCompletion = (
  tx: Prisma.TransactionClient,
  grantedAt: Date,
) => Promise<boolean>;

export async function grantLessonCompletion(
  child: ChildProfile,
  lessonId: string,
  recordCompletion?: RecordCompletion,
): Promise<CompletionRewards> {
  // Read once and passed in so a retry cannot straddle local midnight and take the day's coins under two keys.
  const localDate = localDateIn(env.APP_TIMEZONE, new Date());

  return withSerializationRetry(() =>
    grantLessonCompletionOnce(child, lessonId, localDate, recordCompletion),
  );
}

function grantLessonCompletionOnce(
  child: ChildProfile,
  lessonId: string,
  localDate: string,
  recordCompletion?: RecordCompletion,
): Promise<CompletionRewards> {
  const childId = child.id;
  return prisma.$transaction(
    async (tx) => {
      const grantedAt = new Date();
      if (recordCompletion && !(await recordCompletion(tx, grantedAt))) {
        return readLessonCompletion(tx, childId, lessonId);
      }

      const { quizAttempted, quizCoins } = await readQuizOutcome(
        tx,
        childId,
        lessonId,
      );

      // One read answers both: whether today's daily grant exists and which of this lesson's grants already do.
      const existing = await tx.rewardLedger.findMany({
        where: { childId, sourceId: { in: [lessonId, localDate] } },
        select: { rewardType: true, sourceType: true, sourceId: true },
      });
      const granted = new Set(existing.map(grantKey));

      const specs = computeLessonGrants({
        lessonId,
        quizAttempted,
        quizCoins,
        firstActivityOfDay: !granted.has(
          grantKey({
            rewardType: "coin",
            sourceType: "daily_activity",
            sourceId: localDate,
          }),
        ),
        localDate,
      });

      const fresh = specs.filter((spec) => !granted.has(grantKey(spec)));

      if (fresh.length > 0) {
        await tx.rewardLedger.createMany({
          data: fresh.map((spec) => ({
            childId,
            ...spec,
            createdAt: grantedAt,
          })),
          // Belt to the isolation level's braces: keeps a losing race a no-op rather than a 500 mid-celebration.
          skipDuplicates: true,
        });
      }

      // Order is load-bearing: the streak must be current before a `streak_days` badge is evaluated,
      // and badges must be in the ledger before a `{ badges: n }` character.
      const streak = await updateStreakForActivity(tx, childId, localDate);

      const newBadges = await findNewlyEarnedBadges(tx, child, streak.current);
      if (newBadges.length > 0) {
        await tx.rewardLedger.createMany({
          // `amount: 1` because the ledger is one table. `sourceId` is the slug so the row stays readable,
          // and is set because a NULL escapes the unique index (see `GrantSpec`).
          data: newBadges.map((badge) => ({
            childId,
            rewardType: "badge" as const,
            amount: 1,
            sourceType: "badge_unlock" satisfies GrantSource,
            sourceId: badge.slug,
            badgeId: badge.id,
            createdAt: grantedAt,
          })),
          skipDuplicates: true,
        });
      }

      const totals = await readTotals(tx, childId);
      const newCharacters = await unlockCharacters(
        tx,
        childId,
        {
          stars: totals.stars,
          coins: totals.coins,
          badges: totals.badgeCount,
        },
        grantedAt,
      );

      return {
        starsEarned: sumAmounts(fresh, "star"),
        coinsEarned: sumAmounts(fresh, "coin"),
        newBadges,
        newCharacters,
        // `longest` is deliberately left out of the response (see `CompletionStreakSchema`).
        streak: { current: streak.current, milestone: streak.milestone },
        totals: { stars: totals.stars, coins: totals.coins },
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

function sumAmounts(
  rows: readonly { rewardType: RewardType; amount: number }[],
  rewardType: RewardType,
): number {
  return rows
    .filter((row) => row.rewardType === rewardType)
    .reduce((total, row) => total + row.amount, 0);
}

/** What the lesson's last completed run was given, for a completion sent again because its reply was lost. Writes nothing. */
async function readLessonCompletion(
  tx: Prisma.TransactionClient,
  childId: string,
  lessonId: string,
): Promise<CompletionRewards> {
  const { updatedAt: grantedAt } = await tx.lessonProgress.findUniqueOrThrow({
    where: { childId_lessonId: { childId, lessonId } },
    select: { updatedAt: true },
  });
  const granted = await tx.rewardLedger.findMany({
    where: { childId, createdAt: grantedAt },
    select: {
      rewardType: true,
      amount: true,
      sourceType: true,
      badge: {
        select: {
          id: true,
          slug: true,
          name: true,
          iconAsset: { select: { url: true } },
        },
      },
    },
  });
  const streak = await tx.streak.findUnique({ where: { childId } });
  const totals = await readTotals(tx, childId);

  // The day's coins mark the lesson that moved the streak, for as long as that is still the streak's latest day.
  const hasMovedStreak =
    granted.some(({ sourceType }) => sourceType === "daily_activity") &&
    streak?.lastActivityDate?.toISOString().slice(0, 10) ===
      localDateIn(env.APP_TIMEZONE, grantedAt);

  return {
    starsEarned: sumAmounts(granted, "star"),
    coinsEarned: sumAmounts(granted, "coin"),
    newBadges: granted.flatMap(({ badge }) =>
      badge
        ? [
            {
              id: badge.id,
              slug: badge.slug,
              name: badge.name,
              iconUrl: badge.iconAsset?.url ?? null,
            },
          ]
        : [],
    ),
    newCharacters: await charactersUnlockedAt(tx, childId, grantedAt),
    streak: {
      current: streak?.current ?? 0,
      milestone: hasMovedStreak ? milestoneAt(streak?.current ?? 0) : null,
    },
    totals: { stars: totals.stars, coins: totals.coins },
  };
}

export async function grantStoryCompletion(
  child: ChildProfile,
  storyId: string,
): Promise<StoryCompletionResponse> {
  // Read once and passed in, as in `grantLessonCompletion`, so a retry cannot straddle local midnight.
  const localDate = localDateIn(env.APP_TIMEZONE, new Date());

  return withSerializationRetry(() =>
    grantStoryCompletionOnce(child, storyId, localDate),
  );
}

function grantStoryCompletionOnce(
  child: ChildProfile,
  storyId: string,
  localDate: string,
): Promise<StoryCompletionResponse> {
  const childId = child.id;
  const specs: GrantSpec[] = [
    {
      rewardType: "star",
      amount: REWARD_RULES.storyCompletionStars,
      sourceType: "story_completion",
      sourceId: storyId,
    },
    {
      rewardType: "coin",
      amount: REWARD_RULES.storyCompletionCoins,
      sourceType: "story_completion",
      sourceId: storyId,
    },
  ];

  return prisma.$transaction(
    async (tx) => {
      const written = await tx.rewardLedger.createMany({
        data: specs.map((spec) => ({ childId, ...spec })),
        // The unique index is the guard; this keeps the losing side of a double tap a no-op rather than a 500.
        skipDuplicates: true,
      });

      // Reading is a learning activity, so it moves the streak even when nothing paid out (FR-GAM-06);
      // `updateStreakForActivity` is a no-op on an already-counted day.
      const streak = await updateStreakForActivity(tx, childId, localDate);

      // The same three steps, in the same load-bearing order as a lesson completion; otherwise a child
      // who only reads would never earn the `stories_completed` badge (FR-GAM-04).
      const newBadges = await findNewlyEarnedBadges(tx, child, streak.current);
      if (newBadges.length > 0) {
        await tx.rewardLedger.createMany({
          data: newBadges.map((badge) => ({
            childId,
            rewardType: "badge" as const,
            amount: 1,
            sourceType: "badge_unlock" satisfies GrantSource,
            sourceId: badge.slug,
            badgeId: badge.id,
          })),
          skipDuplicates: true,
        });
      }

      const totals = await readTotals(tx, childId);
      const newCharacters = await unlockCharacters(tx, childId, {
        stars: totals.stars,
        coins: totals.coins,
        badges: totals.badgeCount,
      });

      return {
        alreadyCompleted: written.count === 0,
        granted:
          written.count === 0
            ? null
            : {
                stars: REWARD_RULES.storyCompletionStars,
                coins: REWARD_RULES.storyCompletionCoins,
              },
        newBadges,
        newCharacters,
        streak: { current: streak.current, milestone: streak.milestone },
        totals: { stars: totals.stars, coins: totals.coins },
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Lets a transaction callback and the plain client be interchangeable. */
type LedgerReader = {
  lesson: { findUnique: typeof prisma.lesson.findUnique };
  quizResponse: { findMany: typeof prisma.quizResponse.findMany };
  rewardLedger: { groupBy: typeof prisma.rewardLedger.groupBy };
};

/** Derived from the stored responses, not the request: a client that could report its own total could report any number of coins. */
async function readQuizOutcome(
  tx: LedgerReader,
  childId: string,
  lessonId: string,
): Promise<{ quizAttempted: boolean; quizCoins: number }> {
  const lesson = await tx.lesson.findUnique({
    where: { id: lessonId },
    select: {
      quiz: {
        select: {
          status: true,
          questions: { select: { id: true, definition: true } },
        },
      },
    },
  });

  // A lesson may have no quiz or one still in review (ordinary authoring states); an unpublished quiz pays no star, as it is not served.
  const quiz = lesson?.quiz;
  if (!quiz || !isPublished(quiz) || quiz.questions.length === 0) {
    return { quizAttempted: false, quizCoins: 0 };
  }

  const responses = await tx.quizResponse.findMany({
    where: {
      childId,
      questionId: { in: quiz.questions.map((question) => question.id) },
    },
    select: {
      questionId: true,
      answer: true,
      isCorrect: true,
      attempts: true,
      hintsUsed: true,
      answeredAt: true,
    },
    orderBy: { answeredAt: "desc" },
  });

  // Only the newest submission, which shares one `answeredAt`: a reload before the reward step is served a fresh mix,
  // and paying every question ever answered would add the two sets together.
  const submittedAt = responses[0]?.answeredAt.getTime();
  const submission = responses.filter(
    (response) => response.answeredAt.getTime() === submittedAt,
  );

  const definitions = new Map(
    quiz.questions.map((question) => [question.id, question.definition]),
  );

  return {
    quizAttempted: submission.length > 0,
    quizCoins: submission.reduce(
      (sum, { questionId, ...response }) =>
        sum +
        coinsForResponse({
          definition: definitions.get(questionId),
          ...response,
        }),
      0,
    ),
  };
}

async function readTotals(
  tx: LedgerReader,
  childId: string,
): Promise<RewardTotals & { badgeCount: number }> {
  const sums = await tx.rewardLedger.groupBy({
    by: ["rewardType"],
    where: { childId },
    _sum: { amount: true },
    _count: { _all: true },
  });

  const row = (rewardType: RewardType) =>
    sums.find((entry) => entry.rewardType === rewardType);

  return {
    stars: row("star")?._sum.amount ?? 0,
    coins: row("coin")?._sum.amount ?? 0,
    badgeCount: row("badge")?._count._all ?? 0,
  };
}

/** The one removal from the ledger: an admin deleting a badge takes it from every child who earned it. */
export async function removeEarnedBadges(
  tx: Prisma.TransactionClient,
  badgeIds: string[],
): Promise<void> {
  await tx.rewardLedger.deleteMany({ where: { badgeId: { in: badgeIds } } });
}

export async function getRewardSummary(
  childId: string,
): Promise<RewardSummary> {
  const totals = await readTotals(prisma, childId);
  const streak = await prisma.streak.findUnique({
    where: { childId },
    select: { current: true, lastActivityDate: true },
  });

  return {
    ...totals,
    currentStreak: liveStreakLength(streak, env.APP_TIMEZONE),
  };
}
