import type {
  AdminAccessToken,
  AdminAccessTokenList,
  AiCapabilities,
  AiJobCount,
  AiJobDetail,
  AiJobList,
  AiJobStatus,
  AiJobType,
  AiReviewResult,
  BatchGenerationRef,
  CharacterSheet,
  CreateAdminAccessTokenBody,
  CreatedAdminAccessToken,
  GenerateLessonBody,
  GenerateNarrationBody,
  GenerateQuizBody,
  GenerateStoryBody,
  GenerationJobRef,
  GradeLevelValue,
  Locale,
  PromotedCharacterSheets,
} from "@kidlearn/types";
import { CONTENT_BASE, listQuery } from "@/features/admin/shell/admin-url";
import { type ApiResult, apiFetch } from "@/shared/api/api-client";

/** Which generation paths this deployment has, so a Generate button that would only answer 503 can be hidden. */
export function fetchAiCapabilities(): Promise<ApiResult<AiCapabilities>> {
  return apiFetch<AiCapabilities>("/api/admin/ai/capabilities");
}

/**
 * The server answers only once every model call is done: up to 14 for a lesson, then an AI review of up to three
 * minutes (`IN_APP_REVIEW_TIMEOUT_MS` in the server's `stale-jobs.ts`).
 */
export const GENERATION_TIMEOUT_MS = 8 * 60_000;

// Generation endpoints answer with a job to look up, never the content; `retries: 0` because a replay would spend a second generation.
async function startGeneration<T>(
  kind: string,
  body: unknown,
): Promise<ApiResult<T>> {
  const result = await apiFetch<T>(`/api/admin/ai/generate/${kind}`, {
    method: "POST",
    retries: 0,
    timeoutMs: GENERATION_TIMEOUT_MS,
    body: JSON.stringify(body),
  });
  if (result.ok || result.error.code !== "NETWORK_ERROR") return result;

  // No answer is not a failure: the job may still be running, and asking again would write a second draft.
  return {
    ok: false,
    error: {
      ...result.error,
      message:
        "No answer from the server yet. The draft may still be on its way, so check the AI Queue before generating again.",
    },
  };
}

export function generateLesson(
  body: GenerateLessonBody,
): Promise<ApiResult<GenerationJobRef>> {
  return startGeneration<GenerationJobRef>("lesson", body);
}

export function generateStory(
  body: GenerateStoryBody,
): Promise<ApiResult<GenerationJobRef>> {
  return startGeneration<GenerationJobRef>("story", body);
}

export function generateQuiz(
  body: GenerateQuizBody,
): Promise<ApiResult<GenerationJobRef>> {
  return startGeneration<GenerationJobRef>("quiz", body);
}

export function generateNarration(
  body: GenerateNarrationBody,
): Promise<ApiResult<BatchGenerationRef>> {
  return startGeneration<BatchGenerationRef>("narration", body);
}

export function generateIllustrations(
  storyId: string,
): Promise<ApiResult<BatchGenerationRef>> {
  return startGeneration<BatchGenerationRef>("illustrations", { storyId });
}

const CHARACTER_SHEET_BASE = `${CONTENT_BASE}/character-sheets`;

/** `worldId` narrows to that world plus the world-less sheets. */
export function fetchCharacterSheets(
  filters: { worldId?: string } = {},
): Promise<ApiResult<CharacterSheet[]>> {
  return apiFetch<CharacterSheet[]>(
    `${CHARACTER_SHEET_BASE}${listQuery(filters)}`,
  );
}

export function createCharacterSheet(body: {
  name: string;
  description: string;
  worldId: string | null;
}): Promise<ApiResult<CharacterSheet>> {
  return apiFetch<CharacterSheet>(CHARACTER_SHEET_BASE, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** `slug` is deliberately absent — see the endpoint's description for why. */
export function updateCharacterSheet(
  id: string,
  body: { name?: string; description?: string; worldId?: string | null },
): Promise<ApiResult<CharacterSheet>> {
  return apiFetch<CharacterSheet>(`${CHARACTER_SHEET_BASE}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function promoteJobCharacters(
  jobId: string,
): Promise<ApiResult<PromotedCharacterSheets>> {
  return apiFetch<PromotedCharacterSheets>(`${CHARACTER_SHEET_BASE}/from-job`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify({ jobId }),
  });
}

// `/api/admin/ai/jobs/*` — the human gate.

const AI_JOBS_BASE = "/api/admin/ai/jobs";

export interface AiJobFilters {
  status?: AiJobStatus;
  type?: AiJobType;
  language?: Locale;
  gradeLevel?: GradeLevelValue;
  take?: number;
  skip?: number;
}

export function fetchAiJobs(
  filters: AiJobFilters & { onColdStart?: () => void } = {},
): Promise<ApiResult<AiJobList>> {
  const { onColdStart, ...query } = filters;
  return apiFetch<AiJobList>(`${AI_JOBS_BASE}${listQuery(query)}`, {
    onColdStart,
  });
}

export function fetchAiJob(id: string): Promise<ApiResult<AiJobDetail>> {
  return apiFetch<AiJobDetail>(`${AI_JOBS_BASE}/${id}`);
}

/** The sidebar badge's one number, polled from every CMS screen. */
export function fetchAiJobCount(): Promise<ApiResult<AiJobCount>> {
  return apiFetch<AiJobCount>(`${AI_JOBS_BASE}/count`);
}

/** Approve, which publishes everything the job created (FR-CMS-06). */
export function approveAiJob(id: string): Promise<ApiResult<AiReviewResult>> {
  return apiFetch<AiReviewResult>(`${AI_JOBS_BASE}/${id}/approve`, {
    method: "POST",
    retries: 0,
  });
}

/** Reject. The server requires at least ten characters of reason (FR-AI-08). */
export function rejectAiJob(
  id: string,
  reason: string,
): Promise<ApiResult<AiReviewResult>> {
  return apiFetch<AiReviewResult>(`${AI_JOBS_BASE}/${id}/reject`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify({ reason }),
  });
}

// `/api/admin/access-tokens` — credentials for an admin's own AI assistant over MCP (file 41).

const ACCESS_TOKENS_BASE = "/api/admin/access-tokens";

export function fetchAccessTokens(): Promise<ApiResult<AdminAccessTokenList>> {
  return apiFetch<AdminAccessTokenList>(ACCESS_TOKENS_BASE);
}

/** The secret is in this response and nowhere else; `retries: 0` so a replay cannot mint a second token. */
export function createAccessToken(
  body: CreateAdminAccessTokenBody,
): Promise<ApiResult<CreatedAdminAccessToken>> {
  return apiFetch<CreatedAdminAccessToken>(ACCESS_TOKENS_BASE, {
    method: "POST",
    retries: 0,
    body: JSON.stringify(body),
  });
}

export function revokeAccessToken(
  id: string,
): Promise<ApiResult<AdminAccessToken>> {
  return apiFetch<AdminAccessToken>(`${ACCESS_TOKENS_BASE}/${id}`, {
    method: "DELETE",
  });
}
