import type { Locale, OpenLessonClassResponse } from "@kidlearn/types";
import { listOpenLessons } from "@/features/content/content-api";

const REVALIDATE_SECONDS = 60;

/** Short, because the browser asks again, with retries, when this gives up. */
const TIMEOUT_MS = 3_000;

export interface InitialOpenLessons {
  language: Locale;
  classes: OpenLessonClassResponse[];
}

/** The open lessons for the homepage's first render; `undefined` when the API did not answer in time. */
export async function loadOpenLessons(
  language: Locale,
): Promise<InitialOpenLessons | undefined> {
  const result = await listOpenLessons({
    language,
    retries: 0,
    timeoutMs: TIMEOUT_MS,
    next: { revalidate: REVALIDATE_SECONDS },
  });
  return result.ok ? { language, classes: result.data.classes } : undefined;
}
