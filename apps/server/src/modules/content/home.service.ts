import type { ChildProfile, Lesson } from "@kidlearn/db";
import {
  type LessonThumbnail,
  type Locale,
  pickLocale,
  toLocaleMap,
} from "@kidlearn/types";
import { prisma } from "../../config/prisma.js";
import {
  publishedForChild,
  publishedOnly,
  publishedRelation,
  visibleLessonWhere,
} from "../../shared/utils/published-for-child.js";
import {
  toLessonThumbnail,
  toWorldSummary,
  WORLD_LESSON_ORDER,
  type WorldSummary,
} from "./content.service.js";

export type HomeWorld = WorldSummary & {
  lessonsTotal: number;
  lessonsDone: number;
};

export type NextLesson = {
  id: string;
  title: string;
  worldId: string;
  completed: boolean;
  thumbnail: LessonThumbnail | null;
};

export type StudentHome = {
  worlds: HomeWorld[];
  nextLesson: NextLesson | null;
  hasStories: boolean;
};

type LessonRow = Pick<Lesson, "id" | "title" | "worldId"> & {
  translations: { language: Locale; title: string }[];
  progress: { completedAt: Date | null; updatedAt: Date }[];
};

/**
 * The first unfinished lesson of the world this child touched last, then of the other worlds in the order the home
 * screen shows them. With nothing left, the lesson played longest ago: a replay moves `updatedAt` but never
 * `completedAt`, so going by the latter would offer the same lesson for ever.
 * `lessons` must arrive in `WORLD_LESSON_ORDER`, so home and the world page point at the same one.
 */
export function pickNextLesson<T extends LessonRow>(
  lessons: T[],
  worldOrder: string[],
): T | undefined {
  const lastTouched = (worldId: string) =>
    Math.max(
      0,
      ...lessons
        .filter((lesson) => lesson.worldId === worldId)
        .flatMap(({ progress }) => progress.map((p) => p.updatedAt.getTime())),
    );
  // The sort is stable, so worlds never touched keep the screen's order.
  const byRecency = [...worldOrder].sort(
    (a, b) => lastTouched(b) - lastTouched(a),
  );

  for (const worldId of byRecency) {
    const unfinished = lessons.find(
      (lesson) => lesson.worldId === worldId && !isFinished(lesson),
    );
    if (unfinished) return unfinished;
  }

  const playedAt = ({ progress }: T) => progress[0]?.updatedAt.getTime() ?? 0;
  return [...lessons].sort((a, b) => playedAt(a) - playedAt(b))[0];
}

function isFinished({ progress }: LessonRow): boolean {
  return progress.some(({ completedAt }) => completedAt !== null);
}

export async function getHomeForChild(
  child: ChildProfile,
): Promise<StudentHome> {
  const language = child.preferredLanguage;
  const [worlds, lessons, story] = await Promise.all([
    // Worlds carry no grade tagging, so only the status gate applies.
    prisma.world.findMany({
      where: publishedOnly,
      orderBy: { slug: "asc" },
      include: { mascotAsset: true, translations: true },
    }),
    prisma.lesson.findMany({
      where: visibleLessonWhere(child),
      orderBy: WORLD_LESSON_ORDER,
      select: {
        id: true,
        title: true,
        worldId: true,
        translations: { select: { language: true, title: true } },
        progress: {
          where: { childId: child.id },
          select: { completedAt: true, updatedAt: true },
        },
      },
    }),
    prisma.story.findFirst({
      where: { ...publishedForChild(child), world: publishedRelation },
      select: { id: true },
    }),
  ]);

  const next = pickNextLesson(
    lessons,
    worlds.map(({ id }) => id),
  );
  // Read for the one lesson that shows a picture; a class's worth of explainers is too much to load for this.
  const pictured =
    next &&
    (await prisma.lesson.findFirst({
      where: { id: next.id, ...visibleLessonWhere(child) },
      select: { explainer: true },
    }));

  return {
    worlds: worlds.map((world) => {
      const own = lessons.filter((lesson) => lesson.worldId === world.id);
      return {
        ...toWorldSummary(world, language),
        lessonsTotal: own.length,
        lessonsDone: own.filter(isFinished).length,
      };
    }),
    nextLesson: next
      ? {
          id: next.id,
          title:
            pickLocale(
              toLocaleMap(next.translations, (row) => row.title),
              language,
            ).value ?? next.title,
          worldId: next.worldId,
          completed: isFinished(next),
          thumbnail: toLessonThumbnail(pictured?.explainer ?? null),
        }
      : null,
    hasStories: story !== null,
  };
}
