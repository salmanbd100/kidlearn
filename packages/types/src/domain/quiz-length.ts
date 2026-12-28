/**
 * A child is served 5–8 questions of a lesson's quiz (FR-LSN-04); `QUIZ_SERVED_BY_CLASS` in `quiz/pool.ts` picks
 * the number per class, and the authored pool it is drawn from is bounded by `QUIZ_POOL_BOUNDS`.
 */
export const QUIZ_LENGTH_BOUNDS = { min: 5, max: 8 } as const;
