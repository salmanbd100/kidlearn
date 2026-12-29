import type {
  AdminActivity,
  AdminBadge,
  AdminQuiz,
  AdminQuizDetail,
  AdminQuizQuestion,
  ContentStatusValue,
  EditorContentResourceName,
  QuestionDeleted,
  QuizQuestionType,
} from "@kidlearn/types";
import type { ContentDraft } from "@/features/admin/api/content-api";
import { CONTENT_BASE } from "@/features/admin/shell/admin-url";
import { type ApiResult, apiFetch } from "@/shared/api/api-client";

export function fetchQuiz(quizId: string): Promise<ApiResult<AdminQuizDetail>> {
  return apiFetch<AdminQuizDetail>(`${CONTENT_BASE}/quizzes/${quizId}`);
}

export function fetchQuizzes(): Promise<ApiResult<AdminQuiz[]>> {
  return apiFetch<AdminQuiz[]>(`${CONTENT_BASE}/quizzes`);
}

export function createQuiz(
  title: string | null,
): Promise<ApiResult<AdminQuiz>> {
  return apiFetch<AdminQuiz>(`${CONTENT_BASE}/quizzes`, {
    method: "POST",
    body: JSON.stringify({ title }),
  });
}

export function createQuestion(
  quizId: string,
  body: { format: QuizQuestionType; definition: unknown },
): Promise<ApiResult<AdminQuizQuestion>> {
  return apiFetch<AdminQuizQuestion>(
    `${CONTENT_BASE}/quizzes/${quizId}/questions`,
    { method: "POST", retries: 0, body: JSON.stringify(body) },
  );
}

export function replaceQuestion(
  quizId: string,
  questionId: string,
  body: { format: QuizQuestionType; definition: unknown },
): Promise<ApiResult<AdminQuizQuestion>> {
  return apiFetch<AdminQuizQuestion>(
    `${CONTENT_BASE}/quizzes/${quizId}/questions/${questionId}`,
    { method: "PATCH", retries: 0, body: JSON.stringify(body) },
  );
}

/** `retries: 0`: a delete renumbers the survivors, so a replay would be judged against a moved list. */
export function deleteQuestion(
  quizId: string,
  questionId: string,
): Promise<ApiResult<QuestionDeleted>> {
  return apiFetch<QuestionDeleted>(
    `${CONTENT_BASE}/quizzes/${quizId}/questions/${questionId}`,
    { method: "DELETE", retries: 0 },
  );
}

export function fetchActivity(id: string): Promise<ApiResult<AdminActivity>> {
  return apiFetch<AdminActivity>(`${CONTENT_BASE}/activities/${id}`);
}

export function fetchActivities(): Promise<ApiResult<AdminActivity[]>> {
  return apiFetch<AdminActivity[]>(`${CONTENT_BASE}/activities`);
}

export function createActivity(body: {
  type: string;
  definition: unknown;
}): Promise<ApiResult<AdminActivity>> {
  return apiFetch<AdminActivity>(`${CONTENT_BASE}/activities`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify(body),
  });
}

export function updateActivity(
  id: string,
  body: { type: string; definition: unknown },
): Promise<ApiResult<AdminActivity>> {
  return apiFetch<AdminActivity>(`${CONTENT_BASE}/activities/${id}`, {
    method: "PATCH",
    retries: 0,
    body: JSON.stringify(body),
  });
}

export function fetchBadges(): Promise<ApiResult<AdminBadge[]>> {
  return apiFetch<AdminBadge[]>(`${CONTENT_BASE}/badges`);
}

export function createBadge(
  body: ContentDraft,
): Promise<ApiResult<AdminBadge>> {
  return apiFetch<AdminBadge>(`${CONTENT_BASE}/badges`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify(body),
  });
}

export function updateBadge(
  id: string,
  body: ContentDraft,
): Promise<ApiResult<AdminBadge>> {
  return apiFetch<AdminBadge>(`${CONTENT_BASE}/badges/${id}`, {
    method: "PATCH",
    retries: 0,
    body: JSON.stringify(body),
  });
}

/** Separate from `transitionContent` because the resource unions are separate (see `EDITOR_CONTENT_RESOURCES`); `retries: 0` likewise. */
export function transitionEditorContent<TResult>(
  resource: EditorContentResourceName,
  id: string,
  to: ContentStatusValue,
): Promise<ApiResult<TResult>> {
  return apiFetch<TResult>(`${CONTENT_BASE}/${resource}/${id}/transition`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify({ to }),
  });
}
