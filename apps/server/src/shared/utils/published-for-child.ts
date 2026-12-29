import type { ChildProfile, ContentStatus, GradeLevel } from "@kidlearn/db";

/** The ONE place the student-visibility rule lives (FR-CURR-02). */
export const PUBLISHED_STATUS = "published" as const satisfies ContentStatus;

/** The rule reads only the class, so a caller with a class and no child can apply it too. */
type ChildGrade = Pick<ChildProfile, "gradeLevel">;

export type PublishedForChildWhere = {
  readonly status: typeof PUBLISHED_STATUS;
  readonly gradeLevels: { readonly has: GradeLevel };
};

export function publishedForChild(child: ChildGrade): PublishedForChildWhere {
  return { status: PUBLISHED_STATUS, gradeLevels: { has: child.gradeLevel } };
}

/** Status without a class, for history that must outlive a change of class. */
export const publishedOnly = { status: PUBLISHED_STATUS } as const;

/** To-one relation form: a published row's draft relation would otherwise serve unreviewed content. */
export const publishedRelation = { is: publishedOnly } as const;

export function publishedRelationForChild(child: ChildGrade): {
  readonly is: PublishedForChildWhere;
} {
  return { is: publishedForChild(child) };
}

/** Every gate a lesson is subject to: its own, its topic's and that subject's. Applied in one place because
 * `getLessonForChild` once checked only the first, so a withdrawn topic's bookmarked lesson still played and paid out. */
export function visibleLessonWhere(child: ChildGrade): {
  readonly status: typeof PUBLISHED_STATUS;
  readonly gradeLevels: { readonly has: GradeLevel };
  readonly topic: {
    readonly is: PublishedForChildWhere & {
      readonly subject: { readonly is: PublishedForChildWhere };
    };
  };
} {
  const visible = publishedForChild(child);
  return {
    ...visible,
    topic: { is: { ...visible, subject: publishedRelationForChild(child) } },
  };
}

/** Post-fetch form for an optional relation (`Lesson.activity`/`quiz`): an unpublished one is omitted rather than 404-ing the lesson. */
export function isPublished(
  row: { status: ContentStatus } | null | undefined,
): boolean {
  return row?.status === PUBLISHED_STATUS;
}
