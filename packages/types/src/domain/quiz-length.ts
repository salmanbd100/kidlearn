/**
 * A child is served 5–8 questions of a lesson's quiz (FR-LSN-04); `QUIZ_SERVED_BY_CLASS` in `quiz/pool.ts` picks
 * the number per class, and the authored pool it is drawn from is bounded by `QUIZ_POOL_BOUNDS`.
 */
export const QUIZ_LENGTH_BOUNDS = { min: 5, max: 8 } as const;
/** What a "Generate quiz" click asks for when no count is given, until spec 46 sizes the pool by class. */
export const DEFAULT_QUIZ_LENGTH = 6;
