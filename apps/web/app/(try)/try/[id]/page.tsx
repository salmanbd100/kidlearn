import type { Metadata } from "next";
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

  return (
    <LessonPlayer
      lessonId={id}
      mode="sample"
      exitHref={openLessonsHref(classFromParam(query[CLASS_PARAM]))}
    />
  );
}
