import type {
  AdminLesson,
  AdminLessonSummary,
  AdminStory,
  AdminStorySummary,
  AdminSubject,
  AdminTopic,
  ContentDeleted,
  ContentResourceName,
  ContentStatusValue,
  DeletableContentResourceName,
  DeleteImpact,
  OrderableContentResourceName,
  ReorderedIds,
} from "@kidlearn/types";
import { CONTENT_BASE, listQuery } from "@/features/admin/shell/admin-url";
import { type ApiResult, apiFetch } from "@/shared/api/api-client";

/** `onColdStart` is on this call only: the three lists load together, so wiring all three would fire the message three times. */
export function fetchSubjects(
  options: { onColdStart?: () => void } = {},
): Promise<ApiResult<AdminSubject[]>> {
  return apiFetch<AdminSubject[]>(`${CONTENT_BASE}/subjects`, options);
}

export function fetchTopics(
  options: { subjectId?: string } = {},
): Promise<ApiResult<AdminTopic[]>> {
  return apiFetch<AdminTopic[]>(`${CONTENT_BASE}/topics${listQuery(options)}`);
}

export function fetchLessons(
  options: { topicId?: string } = {},
): Promise<ApiResult<AdminLessonSummary[]>> {
  return apiFetch<AdminLessonSummary[]>(
    `${CONTENT_BASE}/lessons${listQuery(options)}`,
  );
}

/** The whole lesson, explainer included — the list leaves the deck out. */
export function fetchLesson(id: string): Promise<ApiResult<AdminLesson>> {
  return apiFetch<AdminLesson>(`${CONTENT_BASE}/lessons/${id}`);
}

export type ContentDraft = Record<string, unknown>;

export function createContent<TResult>(
  resource: ContentResourceName,
  body: ContentDraft,
): Promise<ApiResult<TResult>> {
  return apiFetch<TResult>(`${CONTENT_BASE}/${resource}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateContent<TResult>(
  resource: ContentResourceName,
  id: string,
  body: ContentDraft,
): Promise<ApiResult<TResult>> {
  return apiFetch<TResult>(`${CONTENT_BASE}/${resource}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function transitionContent<TResult>(
  resource: ContentResourceName,
  id: string,
  to: ContentStatusValue,
): Promise<ApiResult<TResult>> {
  return apiFetch<TResult>(`${CONTENT_BASE}/${resource}/${id}/transition`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify({ to }),
  });
}

/** `orderedIds` must be exactly the siblings shown; the server rejects anything else rather than applying it partially. */
export function reorderContent(
  resource: OrderableContentResourceName,
  orderedIds: string[],
  parentId?: string,
): Promise<ApiResult<ReorderedIds>> {
  return apiFetch<ReorderedIds>(`${CONTENT_BASE}/${resource}/reorder`, {
    method: "PATCH",
    retries: 0,
    body: JSON.stringify({
      orderedIds,
      ...(parentId ? { parentId } : {}),
    }),
  });
}

export function fetchStories(): Promise<ApiResult<AdminStorySummary[]>> {
  return apiFetch<AdminStorySummary[]>(`${CONTENT_BASE}/stories`);
}

export function fetchStory(id: string): Promise<ApiResult<AdminStory>> {
  return apiFetch<AdminStory>(`${CONTENT_BASE}/stories/${id}`);
}

export function createStory(
  body: ContentDraft,
): Promise<ApiResult<AdminStory>> {
  return apiFetch<AdminStory>(`${CONTENT_BASE}/stories`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify(body),
  });
}

export function updateStory(
  id: string,
  body: ContentDraft,
): Promise<ApiResult<AdminStory>> {
  return apiFetch<AdminStory>(`${CONTENT_BASE}/stories/${id}`, {
    method: "PATCH",
    // A repeat would add the new pages a second time.
    retries: 0,
    body: JSON.stringify(body),
  });
}

export function transitionStory(
  id: string,
  to: ContentStatusValue,
): Promise<ApiResult<AdminStory>> {
  return apiFetch<AdminStory>(`${CONTENT_BASE}/stories/${id}/transition`, {
    method: "POST",
    retries: 0,
    body: JSON.stringify({ to }),
  });
}

/** What a delete would take with it, for the confirmation to say before anything goes. */
export function fetchDeleteImpact(
  resource: DeletableContentResourceName,
  id: string,
): Promise<ApiResult<DeleteImpact>> {
  return apiFetch<DeleteImpact>(
    `${CONTENT_BASE}/${resource}/${id}/delete-impact`,
  );
}

export function deleteContent(
  resource: DeletableContentResourceName,
  id: string,
): Promise<ApiResult<ContentDeleted>> {
  return apiFetch<ContentDeleted>(`${CONTENT_BASE}/${resource}/${id}`, {
    method: "DELETE",
    retries: 0,
  });
}
