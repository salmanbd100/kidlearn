import type { LessonDetailResponse } from "@kidlearn/types";
import type { Locale } from "@/shared/lib/locale";
import type { PendingWrites } from "../pending-writes";

/**
 * Who is playing. Only a `child` leaves a record; `preview` is an admin checking a lesson, and `sample` a visitor
 * trying one without an account (FR-SITE-06).
 */
export type LessonMode = "child" | "preview" | "sample";

export interface LessonStepProps {
  lesson: LessonDetailResponse;
  onComplete: () => void;
  /** The interface's locale, except in an admin preview where it is the language under review. */
  locale: Locale;
  mode?: LessonMode;
  pendingWrites?: PendingWrites;
}
