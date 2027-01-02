import type {
  LessonDetailResponse,
  Locale,
  OpenLessonClassResponse,
  StoryDetailResponse,
  StorySummaryResponse,
  StudentHomeResponse,
  SubjectSummaryResponse,
  SubjectTopicLessonsResponse,
} from "@kidlearn/types";
import { type ApiResult, apiFetch } from "@/shared/api/api-client";

export interface ContentFetchOptions {
  onColdStart?: () => void;
}

/** Admin preview params: the only query parameters on this API. */
export interface LessonPreviewOptions {
  isPreview?: boolean;
  language?: Locale;
}

export function getHome(
  options: ContentFetchOptions = {},
): Promise<ApiResult<StudentHomeResponse>> {
  return apiFetch<StudentHomeResponse>("/api/content/home", {
    onColdStart: options.onColdStart,
  });
}

export interface SubjectLessons {
  subject: SubjectSummaryResponse;
  topics: SubjectTopicLessonsResponse[];
}

export function listSubjectLessons(
  subjectId: string,
  options: ContentFetchOptions = {},
): Promise<ApiResult<SubjectLessons>> {
  return apiFetch<SubjectLessons>(
    `/api/content/subjects/${subjectId}/lessons`,
    {
      onColdStart: options.onColdStart,
    },
  );
}

export function getLesson(
  lessonId: string,
  options: ContentFetchOptions & LessonPreviewOptions = {},
): Promise<ApiResult<{ lesson: LessonDetailResponse }>> {
  const query = options.isPreview
    ? `?preview=1&lang=${options.language ?? "en"}`
    : "";

  return apiFetch<{ lesson: LessonDetailResponse }>(
    `/api/content/lessons/${lessonId}${query}`,
    { onColdStart: options.onColdStart },
  );
}

/** The lessons anyone may play (FR-SITE-06). Needs no session. */
export function listOpenLessons(
  options: ContentFetchOptions & { language: Locale },
): Promise<ApiResult<{ classes: OpenLessonClassResponse[] }>> {
  return apiFetch<{ classes: OpenLessonClassResponse[] }>(
    `/api/open-lessons?lang=${options.language}`,
    { onColdStart: options.onColdStart },
  );
}

export function getOpenLesson(
  lessonId: string,
  options: ContentFetchOptions & { language: Locale },
): Promise<ApiResult<{ lesson: LessonDetailResponse }>> {
  return apiFetch<{ lesson: LessonDetailResponse }>(
    `/api/open-lessons/${encodeURIComponent(lessonId)}?lang=${options.language}`,
    { onColdStart: options.onColdStart },
  );
}

export function listStories(
  options: ContentFetchOptions = {},
): Promise<ApiResult<{ stories: StorySummaryResponse[] }>> {
  return apiFetch<{ stories: StorySummaryResponse[] }>("/api/content/stories", {
    onColdStart: options.onColdStart,
  });
}

export function getStory(
  storyId: string,
  options: ContentFetchOptions = {},
): Promise<ApiResult<{ story: StoryDetailResponse }>> {
  return apiFetch<{ story: StoryDetailResponse }>(
    `/api/content/stories/${storyId}`,
    { onColdStart: options.onColdStart },
  );
}
