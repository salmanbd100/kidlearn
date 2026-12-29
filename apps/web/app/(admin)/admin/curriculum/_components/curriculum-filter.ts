import type {
  AdminLessonSummary,
  AdminSubject,
  AdminTopic,
  GradeLevelValue,
} from "@kidlearn/types";

export type ClassFilter = GradeLevelValue | "all";

export interface CurriculumView {
  classFilter: ClassFilter;
  isDraftsOnly: boolean;
  subjectId?: string;
  topicId?: string;
  lessonId?: string;
}

export interface CurriculumTree {
  subjects: AdminSubject[];
  topics: AdminTopic[];
  lessons: AdminLessonSummary[];
}

export interface BranchCounts {
  lessonCount: number;
  draftCount: number;
}

/** What the three columns show for a view, with the selection narrowed to rows that are really there. */
export function filterCurriculum(tree: CurriculumTree, view: CurriculumView) {
  const isInClass = (row: { gradeLevels: GradeLevelValue[] }) =>
    view.classFilter === "all" || row.gradeLevels.includes(view.classFilter);

  const subjects = tree.subjects.filter(isInClass);
  const subjectIds = new Set(subjects.map((one) => one.id));
  const topics = tree.topics.filter(
    (one) => isInClass(one) && subjectIds.has(one.subjectId),
  );
  const topicIds = new Set(topics.map((one) => one.id));
  const lessons = tree.lessons.filter(
    (one) => isInClass(one) && topicIds.has(one.topicId),
  );

  const topicCounts = new Map<string, BranchCounts>();
  for (const topic of topics) {
    const inside = lessons.filter((one) => one.topicId === topic.id);
    topicCounts.set(topic.id, {
      lessonCount: inside.length,
      draftCount: inside.filter(isDraft).length,
    });
  }

  const subjectCounts = new Map<string, BranchCounts>();
  for (const subject of subjects) {
    const inside = topics.filter((one) => one.subjectId === subject.id);
    const counts = {
      lessonCount: 0,
      draftCount: inside.filter(isDraft).length,
    };
    for (const topic of inside) {
      counts.lessonCount += topicCounts.get(topic.id)?.lessonCount ?? 0;
      counts.draftCount += topicCounts.get(topic.id)?.draftCount ?? 0;
    }
    subjectCounts.set(subject.id, counts);
  }

  // The selected row stays listed, or publishing it would make it vanish mid-review.
  const isListed = (
    row: { id: string; status: string },
    selectedId: string | undefined,
    counts?: Map<string, BranchCounts>,
  ) =>
    !view.isDraftsOnly ||
    row.id === selectedId ||
    row.status === "draft" ||
    (counts?.get(row.id)?.draftCount ?? 0) > 0;

  const listedSubjects = subjects.filter((one) =>
    isListed(one, view.subjectId, subjectCounts),
  );
  const subject = listedSubjects.find((one) => one.id === view.subjectId);

  const listedTopics = topics.filter(
    (one) =>
      one.subjectId === subject?.id && isListed(one, view.topicId, topicCounts),
  );
  const topic = listedTopics.find((one) => one.id === view.topicId);

  const listedLessons = lessons.filter(
    (one) => one.topicId === topic?.id && isListed(one, view.lessonId),
  );
  const lesson = listedLessons.find((one) => one.id === view.lessonId);

  return {
    subjects: listedSubjects,
    topics: listedTopics,
    lessons: listedLessons,
    subject,
    topic,
    lesson,
    subjectCounts,
    topicCounts,
    draftCount: [...subjects, ...topics, ...lessons].filter(isDraft).length,
  };
}

/**
 * The full sibling order after dragging a filtered list: the server refuses a list that leaves hidden
 * siblings out, so the shown rows swap among the places they already held and the hidden ones stay put.
 */
export function mergeShownOrder(
  siblingIds: string[],
  shownIds: string[],
): string[] {
  const shown = new Set(shownIds);
  let next = 0;
  return siblingIds.map((id) => (shown.has(id) ? shownIds[next++] : id));
}

function isDraft(row: { status: string }): boolean {
  return row.status === "draft";
}
