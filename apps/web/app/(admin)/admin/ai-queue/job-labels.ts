import type {
  AiJobStatus,
  AiJobSummary,
  AiJobType,
  AiProvider,
  AiReviewDecision,
} from "@kidlearn/types";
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

/** The vendor's product name, which is what a reviewer recognises; the model id follows it. */
const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  anthropic: "Claude",
  gemini: "Gemini",
  google_tts: "Google Cloud TTS",
  openai: "OpenAI",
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
