import { GRADE_LEVELS, type GradeLevelValue } from "@kidlearn/types";
import { SITE_ROUTES } from "./site-routes";

/** The homepage section that lists the open lessons. */
export const OPEN_LESSONS_ID = "lessons";

/** For a link on the homepage itself: with a path, any query in the address makes it a reload that loses the class. */
export const OPEN_LESSONS_HASH = `#${OPEN_LESSONS_ID}`;

/** `?class=3`, carried through a lesson and back so a visitor returns to the class they were looking at. */
export const CLASS_PARAM = "class";

export function classNumber(gradeLevel: GradeLevelValue): number {
  return GRADE_LEVELS.indexOf(gradeLevel) + 1;
}

export function classFromParam(value: unknown): GradeLevelValue | undefined {
  return GRADE_LEVELS.find((grade) => String(classNumber(grade)) === value);
}

export function openLessonsHref(gradeLevel?: GradeLevelValue): string {
  const query =
    gradeLevel === undefined
      ? ""
      : `?${CLASS_PARAM}=${classNumber(gradeLevel)}`;
  return `${SITE_ROUTES.home}${query}${OPEN_LESSONS_HASH}`;
}

export function tryLessonHref(
  lessonId: string,
  gradeLevel: GradeLevelValue,
): string {
  return `/try/${lessonId}?${CLASS_PARAM}=${classNumber(gradeLevel)}`;
}
