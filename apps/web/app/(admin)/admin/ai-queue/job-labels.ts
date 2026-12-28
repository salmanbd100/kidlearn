import type {
  AiJobStatus,
  AiJobSummary,
  AiJobType,
  AiReviewDecision,
} from "@kidlearn/types";
import { NEEDS_EDITS_SCORE } from "@/features/admin/review/ReviewPanel";
import { AI_PROVIDER_LABELS } from "@/features/admin/ui/admin-labels";
import type { ChipTone } from "@/features/admin/ui/StatusChip";
import { formatRelative } from "@/shared/lib/relative-time";

/** Names what the work is rather than the cost-bucket enum ("Audio" hides intro vs story page). */
export const AI_JOB_TYPE_LABELS: Record<AiJobType, string> = {
  lesson: "Lesson",
  story: "Story",
  quiz: "Quiz",
  audio: "Narration",
  image: "Illustration",
};

export const AI_JOB_STATUS_LABELS: Record<AiJobStatus, string> = {
  pending: "Pending",
  generating: "Generating",
  awaiting_review: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
  failed: "Failed",
};

const AI_DECISION_LABELS: Record<AiReviewDecision, string> = {
  approve: "Approved as generated",
  edit_then_approve: "Edited by a reviewer, then approved",
  reject: "Rejected",
};

export function decisionLabel(
  decision: AiReviewDecision,
  status: AiJobStatus,
): string {
  if (decision === "edit_then_approve" && status === "awaiting_review") {
    return "Edited by a reviewer — not yet approved";
  }
  return AI_DECISION_LABELS[decision];
}

export function formatRelativeAge(
  isoTimestamp: string,
  now: Date = new Date(),
): string {
  return formatRelative(new Date(isoTimestamp), "en", now);
}

/**
 * The reviewer's provenance line (FR-AI-10), on the queue row and the detail page alike. The client name is the
 * assistant's own claim, so it is labelled as such — a client calling itself "Gemini" never reads as a Gemini job;
 * what is not in doubt is which admin's token submitted it.
 */
export function provenanceLabel(
  job: Pick<
    AiJobSummary,
    "source" | "client" | "requestedBy" | "provider" | "model"
  >,
): string {
  const requester =
    job.requestedBy === null ? "" : ` · requested by ${job.requestedBy}`;
  if (job.source === "in_app") {
    // A job that failed before any provider answered has none to name.
    if (job.provider === null) return `Generated in KidLearn${requester}`;
    const model = job.model === null ? "" : ` (${job.model})`;
    return `Generated in KidLearn by ${AI_PROVIDER_LABELS[job.provider]}${model}${requester}`;
  }

  const client =
    job.client === null
      ? "an AI assistant"
      : `${job.client.name}${job.client.version === null ? "" : ` ${job.client.version}`} (self-reported)`;
  return `Written by ${client} via MCP${requester}`;
}

/**
 * The queue row's digest of the AI review. A text draft without a completed review always says so — a missing review
 * must never look like a clean one. Narration and pictures are never judged, so they say nothing.
 */
export function reviewBadges(
  job: Pick<AiJobSummary, "type" | "status" | "review">,
): { label: string; tone: ChipTone }[] {
  if (job.type === "audio" || job.type === "image") return [];
  // Nothing was written, so there was nothing to review.
  if (job.status === "failed" && !job.review) return [];

  const badges: { label: string; tone: ChipTone }[] = [];
  if (job.review?.flagged) badges.push({ label: "Flagged", tone: "review" });
  badges.push(
    job.review?.minScore
      ? {
          label: `Lowest score ${job.review.minScore}/5`,
          tone: job.review.minScore <= NEEDS_EDITS_SCORE ? "review" : "quiet",
        }
      : { label: "Not reviewed by AI", tone: "quiet" },
  );
  // Beside a score only: "Not reviewed by AI" already covers the rest.
  if (
    job.review?.minScore &&
    !job.review.flagged &&
    job.review.moderationStatus !== "complete"
  ) {
    badges.push({ label: "Not moderated", tone: "quiet" });
  }
  return badges;
}
