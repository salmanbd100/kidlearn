import { GradeLevelSchema } from "@kidlearn/types";
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import type { CurriculumView } from "./curriculum-filter";

export const CURRICULUM_VIEW_KEY = "kidlearn.admin.curriculum-view";

const DEFAULT_VIEW: CurriculumView = {
  classFilter: "CLASS_1",
  isDraftsOnly: false,
};

const StoredViewSchema = z.object({
  classFilter: z.union([GradeLevelSchema, z.literal("all")]),
  isDraftsOnly: z.boolean(),
  subjectId: z.string().optional(),
  topicId: z.string().optional(),
  lessonId: z.string().optional(),
});

/** Kept for the tab, so a refresh or a trip to the quiz editor comes back to the same place. */
export function useCurriculumView() {
  // Safe to read here: `AdminGuard` never renders the screen on the server.
  const [view, setView] = useState<CurriculumView>(readStoredView);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(CURRICULUM_VIEW_KEY, JSON.stringify(view));
    } catch {
      // Storage can be blocked; the screen then only forgets its place.
    }
  }, [view]);

  const updateView = useCallback(
    (change: Partial<CurriculumView>) =>
      setView((current) => ({ ...current, ...change })),
    [],
  );

  return [view, updateView] as const;
}

function readStoredView(): CurriculumView {
  if (typeof window === "undefined") return DEFAULT_VIEW;
  try {
    const stored = window.sessionStorage.getItem(CURRICULUM_VIEW_KEY);
    const parsed = StoredViewSchema.safeParse(JSON.parse(stored ?? "null"));
    return parsed.success ? parsed.data : DEFAULT_VIEW;
  } catch {
    return DEFAULT_VIEW;
  }
}
