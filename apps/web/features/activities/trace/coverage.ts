import type { Point } from "./geometry";

export interface CoverageState {
  covered: boolean[];
  frontier: number;
}

export const DEFAULT_TOLERANCE = 12;

export const LOOK_AHEAD = 5;

export const JITTER_BEHIND = 2;

export const COMPLETE_RATIO = 0.9;

export function createCoverage(total: number): CoverageState {
  return { covered: Array.from({ length: total }, () => false), frontier: -1 };
}

export function countCovered(state: CoverageState): number {
  return state.covered.reduce(
    (total, isCovered) => total + (isCovered ? 1 : 0),
    0,
  );
}

function isWithin(a: Point, b: Point, tolerance: number): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy <= tolerance * tolerance;
}

/** The frontier never rests behind samples already covered, or the look-ahead would stop short of the next gap. */
function pastCovered(covered: readonly boolean[], frontier: number): number {
  let reached = frontier;
  while (covered[reached + 1] === true) reached += 1;
  return reached;
}

/**
 * Returns the same reference when nothing new was covered: the rAF loop compares identity before
 * touching React state.
 */
export function updateCoverage(
  points: readonly Point[],
  state: CoverageState,
  pointer: Point,
  tolerance: number = DEFAULT_TOLERANCE,
  lookAhead: number = LOOK_AHEAD,
): CoverageState {
  if (points.length === 0) return state;

  const from = Math.max(0, state.frontier - JITTER_BEHIND);
  const to = Math.min(points.length - 1, state.frontier + lookAhead);

  let covered: boolean[] | undefined;
  let frontier = state.frontier;

  for (let index = from; index <= to; index += 1) {
    if (state.covered[index] === true) continue;

    const point = points[index];
    if (point === undefined || !isWithin(point, pointer, tolerance)) continue;

    covered ??= [...state.covered];
    covered[index] = true;
    frontier = Math.max(frontier, index);
  }

  if (covered === undefined) return state;
  return { covered, frontier: pastCovered(covered, frontier) };
}

/**
 * Where the child picks up after lifting. Samples skipped too far behind the frontier can no longer be covered; once
 * they alone hold the stroke below `COMPLETE_RATIO`, the frontier goes back to the first of them. Otherwise the same
 * reference: a slip that will be forgiven does not send the child back.
 */
export function resumeAfterLift(state: CoverageState): CoverageState {
  const total = state.covered.length;
  const lost = state.covered
    .slice(0, Math.max(0, state.frontier - JITTER_BEHIND))
    .filter((isCovered) => !isCovered).length;
  if (total - lost >= total * COMPLETE_RATIO) return state;

  return { ...state, frontier: state.covered.indexOf(false) - 1 };
}

export function isStrokeComplete(state: CoverageState, total: number): boolean {
  if (total <= 0) return false;
  return countCovered(state) / total >= COMPLETE_RATIO;
}
