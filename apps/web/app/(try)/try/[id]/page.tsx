import { defaultReadAloud } from "@kidlearn/types";
import type { Metadata } from "next";
import { ReadAloudOverride } from "@/features/children/active-child";
import { LessonPlayer } from "@/features/lesson/LessonPlayer";
import {
  CLASS_PARAM,
  classFromParam,
  openLessonsHref,
} from "@/features/site/open-lesson-links";

export const metadata: Metadata = { title: "Try a lesson — KidLearn" };

export default async function TryLessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const gradeLevel = classFromParam(query[CLASS_PARAM]);

  return (
    // As for a new child of that class (FR-PROF-08). A link that names no class might be a Class 1 child's, so it is on.
    <ReadAloudOverride
      isOn={gradeLevel === undefined || defaultReadAloud(gradeLevel)}
    >
      <LessonPlayer
        lessonId={id}
        mode="sample"
        exitHref={openLessonsHref(gradeLevel)}
      />
    </ReadAloudOverride>
  );
}
