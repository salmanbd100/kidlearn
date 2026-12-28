/**
 * Quiz pools and the served mix (FR-QUIZ-10, spec 48). A lesson's quiz is a pool larger than what one child
 * is served; the server picks the served set by fixed bands over the child's recent first-attempt accuracy.
 * Pure: no model, no clock, no randomness beyond the seed it is given (FR-AI-16).
 */
import { z } from "zod";
import { GRADE_LEVELS, type GradeLevelValue } from "../api/children.js";

export const QUIZ_DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const QuizDifficultySchema = z.enum(QUIZ_DIFFICULTIES);
export type QuizDifficulty = z.infer<typeof QuizDifficultySchema>;

/** What a question without a `difficulty` counts as — every payload written before spec 48. */
export const DEFAULT_QUIZ_DIFFICULTY: QuizDifficulty = "medium";

/** The most hints one question may carry, and so the most a child can open on it (FR-QUIZ-09). */
export const QUIZ_HINTS_MAX = 2;

/** How many questions a hand-authored or generated quiz may hold. */
export const QUIZ_POOL_BOUNDS = { min: 5, max: 12 } as const;

/** How many questions file 46's generator writes for a lesson of each class. */
export const QUIZ_POOL_BY_CLASS = {
  CLASS_1: 8,
  CLASS_2: 9,
  CLASS_3: 10,
  CLASS_4: 12,
  CLASS_5: 12,
} as const satisfies Record<GradeLevelValue, number>;

/** How many questions one child is served (FR-LSN-04 — always within `QUIZ_LENGTH_BOUNDS`). */
export const QUIZ_SERVED_BY_CLASS = {
  CLASS_1: 5,
  CLASS_2: 6,
  CLASS_3: 6,
  CLASS_4: 7,
  CLASS_5: 8,
} as const satisfies Record<GradeLevelValue, number>;

/** The fewest questions of each tier a pool larger than its serve size should hold. */
export const QUIZ_TIER_MINIMUM_BY_CLASS = {
  CLASS_1: 2,
  CLASS_2: 2,
  CLASS_3: 2,
  CLASS_4: 3,
  CLASS_5: 3,
} as const satisfies Record<GradeLevelValue, number>;

export const MIX_BANDS = ["default", "low", "mid", "high"] as const;
export type MixBand = (typeof MIX_BANDS)[number];

/** Share of the served questions per tier, for each band (spec 48 D4). */
export const MIX_BAND_SHARES = {
  default: { easy: 0.3, medium: 0.5, hard: 0.2 },
  low: { easy: 0.5, medium: 0.4, hard: 0.1 },
  mid: { easy: 0.3, medium: 0.5, hard: 0.2 },
  high: { easy: 0.1, medium: 0.4, hard: 0.5 },
} as const satisfies Record<MixBand, Record<QuizDifficulty, number>>;

/** The window and floor the band is read over: the child's last 20 responses in the subject, at least 6. */
export const MIX_RECENT_RESPONSES = 20;
export const MIX_MIN_RESPONSES = 6;

/** Accuracy is a fraction in [0, 1]; `responses` is how many it was taken over. */
export function mixBandFor(accuracy: number, responses: number): MixBand {
  if (responses < MIX_MIN_RESPONSES) return "default";
  if (accuracy < 0.6) return "low";
  if (accuracy <= 0.85) return "mid";
  return "high";
}

/** A lesson tagged to several classes is sized for the youngest; one tagged to none falls back to `fallback`. */
export function lowestGrade(
  grades: readonly GradeLevelValue[],
  fallback: GradeLevelValue,
): GradeLevelValue {
  return GRADE_LEVELS.find((grade) => grades.includes(grade)) ?? fallback;
}

export interface PoolQuestion {
  id: string;
  difficulty?: QuizDifficulty;
  sortOrder: number;
}

export interface ServedMixInput {
  pool: readonly PoolQuestion[];
  /** First-attempt accuracy over `responses` recent answers, in [0, 1]. */
  accuracy: number;
  responses: number;
  grade: GradeLevelValue;
  seed: number;
}

export interface ServedMix {
  questionIds: string[];
  band: MixBand;
}

const TIER_ORDER = { easy: 0, medium: 1, hard: 2 } as const;

/** Picks the served set. Served order is easy → medium → hard, then `sortOrder`. */
export function planServedMix(input: ServedMixInput): ServedMix {
  const band = mixBandFor(input.accuracy, input.responses);
  const serveSize = QUIZ_SERVED_BY_CLASS[input.grade];

  const tiers: Record<QuizDifficulty, PoolQuestion[]> = {
    easy: [],
    medium: [],
    hard: [],
  };
  for (const question of [...input.pool].sort(bySortOrder)) {
    tiers[question.difficulty ?? DEFAULT_QUIZ_DIFFICULTY].push(question);
  }

  let chosen: PoolQuestion[];
  if (input.pool.length <= serveSize) {
    chosen = [...input.pool];
  } else {
    const counts = fitToAvailable(
      largestRemainder(MIX_BAND_SHARES[band], serveSize),
      {
        easy: tiers.easy.length,
        medium: tiers.medium.length,
        hard: tiers.hard.length,
      },
    );
    const random = mulberry32(input.seed);
    chosen = QUIZ_DIFFICULTIES.flatMap((tier) =>
      seededShuffle(tiers[tier], random).slice(0, counts[tier]),
    );
  }

  return {
    questionIds: chosen.sort(byServedOrder).map((question) => question.id),
    band,
  };
}

function bySortOrder(a: PoolQuestion, b: PoolQuestion): number {
  return a.sortOrder - b.sortOrder;
}

function byServedOrder(a: PoolQuestion, b: PoolQuestion): number {
  const tier =
    TIER_ORDER[a.difficulty ?? DEFAULT_QUIZ_DIFFICULTY] -
    TIER_ORDER[b.difficulty ?? DEFAULT_QUIZ_DIFFICULTY];
  return tier !== 0 ? tier : bySortOrder(a, b);
}

type TierCounts = Record<QuizDifficulty, number>;

/** Ties on the remainder go to the tier the band leans toward (the larger share), then medium first. */
const REMAINDER_TIE_ORDER: readonly QuizDifficulty[] = [
  "medium",
  "easy",
  "hard",
];

function largestRemainder(
  shares: Record<QuizDifficulty, number>,
  total: number,
): TierCounts {
  const exact = QUIZ_DIFFICULTIES.map((tier) => ({
    tier,
    value: shares[tier] * total,
  }));
  const counts: TierCounts = { easy: 0, medium: 0, hard: 0 };
  for (const { tier, value } of exact) counts[tier] = Math.floor(value);

  let left = total - QUIZ_DIFFICULTIES.reduce((sum, t) => sum + counts[t], 0);
  const byRemainder = [...exact].sort((a, b) => {
    const diff =
      b.value - Math.floor(b.value) - (a.value - Math.floor(a.value));
    // Float noise (0.3 × 5 = 1.4999…) must not decide a tie.
    if (Math.abs(diff) > 1e-9) return diff;
    return (
      shares[b.tier] - shares[a.tier] ||
      REMAINDER_TIE_ORDER.indexOf(a.tier) - REMAINDER_TIE_ORDER.indexOf(b.tier)
    );
  });
  for (const { tier } of byRemainder) {
    if (left === 0) break;
    counts[tier] += 1;
    left -= 1;
  }
  return counts;
}

/** Which tiers a short tier borrows from, nearest first; medium leans toward easy on a tie. */
const DONORS: Record<QuizDifficulty, readonly QuizDifficulty[]> = {
  easy: ["medium", "hard"],
  medium: ["easy", "hard"],
  hard: ["medium", "easy"],
};

/** Caller guarantees the target total is at most the pool size, so every deficit finds a donor. */
function fitToAvailable(target: TierCounts, available: TierCounts): TierCounts {
  const counts: TierCounts = {
    easy: Math.min(target.easy, available.easy),
    medium: Math.min(target.medium, available.medium),
    hard: Math.min(target.hard, available.hard),
  };
  // Fixed before any borrowing: a tier that has lent past its target is not short.
  const shortfall: TierCounts = {
    easy: target.easy - counts.easy,
    medium: target.medium - counts.medium,
    hard: target.hard - counts.hard,
  };
  for (const tier of QUIZ_DIFFICULTIES) {
    let deficit = shortfall[tier];
    if (deficit === 0) continue;
    const donors =
      tier === "medium"
        ? [...DONORS.medium].sort(
            (a, b) =>
              available[b] - counts[b] - (available[a] - counts[a]) ||
              DONORS.medium.indexOf(a) - DONORS.medium.indexOf(b),
          )
        : DONORS[tier];
    for (const donor of donors) {
      const spare = available[donor] - counts[donor];
      const moved = Math.min(spare, deficit);
      counts[donor] += moved;
      deficit -= moved;
      if (deficit === 0) break;
    }
  }
  return counts;
}

/** FNV-1a over the parts, so the seed is stable across processes and deploys. */
export function seedFrom(...parts: readonly string[]): number {
  let hash = 0x811c9dc5;
  for (const char of parts.join("\u0000")) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], random: () => number): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
