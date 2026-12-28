import { QUIZ_POOL_BOUNDS } from "@kidlearn/types";
import { prisma } from "../../../config/prisma.js";
import { PROVIDER_TIMEOUT_MS } from "./providers/google-genai-client.js";

/** Attempts `runGenerationJob` makes at one job. Declared here, not there: it imports this module. */
export const GENERATION_MAX_ATTEMPTS = 2;

/** The lesson body and its explainer cards. */
const LESSON_CALLS_BEFORE_QUIZ = 2;

/**
 * An in-app job's review budget. Longer than an MCP submission's (`AI_REVIEW_TIMEOUT_MS`): the admin is already waiting
 * minutes for the lesson, and a report cut short is worth more than the seconds saved.
 */
export const IN_APP_REVIEW_TIMEOUT_MS = 2 * PROVIDER_TIMEOUT_MS;

// The longest job is a lesson at the top of the pool bound: its body, its explainer cards, then one call per question, every call bounded by `PROVIDER_TIMEOUT_MS`, every attempt repeating them, then its AI review. Derived, so a wider bound
// (spec 43 took it to 5–8, spec 48 to 5–12) cannot reap a job that is still running and let a regeneration duplicate its
// drafts. A row still `pending`/`generating` after this belongs to a killed process.
export const STALE_JOB_AFTER_MS =
  GENERATION_MAX_ATTEMPTS *
    (LESSON_CALLS_BEFORE_QUIZ + QUIZ_POOL_BOUNDS.max) *
    PROVIDER_TIMEOUT_MS +
  IN_APP_REVIEW_TIMEOUT_MS +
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
