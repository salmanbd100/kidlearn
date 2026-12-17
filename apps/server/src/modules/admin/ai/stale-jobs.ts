import { QUIZ_LENGTH_BOUNDS } from "@kidlearn/types";
import { prisma } from "../../../config/prisma.js";
import { PROVIDER_TIMEOUT_MS } from "./providers/google-genai-client.js";

/** Attempts `runGenerationJob` makes at one job. Declared here, not there: it imports this module. */
export const GENERATION_MAX_ATTEMPTS = 2;

// The longest job is a lesson or a quiz at the top of the quiz-length bound: one call for the lesson plus one per
// question, every call bounded by `PROVIDER_TIMEOUT_MS`, every attempt repeating them. Derived, so a wider bound
// (spec 43 took it from 3–5 to 5–8) cannot reap a job that is still running and let a regeneration duplicate its
// drafts. A row still `pending`/`generating` after this belongs to a killed process.
export const STALE_JOB_AFTER_MS =
  GENERATION_MAX_ATTEMPTS * (1 + QUIZ_LENGTH_BOUNDS.max) * PROVIDER_TIMEOUT_MS +
  5 * 60_000;

// Fails jobs stranded in `pending`/`generating`; otherwise they block regeneration and cannot be rejected.
// Run before reading job state rather than on a timer. Reaped jobs keep counting against the budget: their call count is unknown.
export async function failStaleJobs(now: Date = new Date()): Promise<number> {
  const { count } = await prisma.aIGenerationJob.updateMany({
    where: {
      status: { in: ["pending", "generating"] },
      updatedAt: { lt: new Date(now.getTime() - STALE_JOB_AFTER_MS) },
    },
    data: {
      status: "failed",
      rawOutput: {
        error:
          "The job did not finish — its process stopped before recording a result. Generate it again.",
      },
    },
  });

  return count;
}
