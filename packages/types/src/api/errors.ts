// The API's error vocabulary.

export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL",
  /** COPPA consent has not been recorded for this parent yet. */
  "CONSENT_REQUIRED",
  /** The `429` from the per-IP flood guard on every `/api/*` route; the `RateLimit` header says when it resets. */
  "RATE_LIMITED",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
