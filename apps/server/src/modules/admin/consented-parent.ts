import type { Prisma } from "@kidlearn/db";
import { CONSENT_VERSION } from "@kidlearn/types";

/** `hasCurrentConsent` as a filter. Consent to an older text was given on the promise that only the parent sees the child. */
export const consentedParent = {
  consentGivenAt: { not: null },
  consentVersion: CONSENT_VERSION,
} as const satisfies Prisma.ParentWhereInput;
