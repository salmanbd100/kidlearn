"use client";

import type {
  AdminLessonSummary,
  AdminSubject,
  AdminTopic,
  ContentResourceName,
  ContentStatusValue,
  GradeLevelValue,
  OrderableContentResourceName,
} from "@kidlearn/types";
import { isContentEditable } from "@kidlearn/types";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kidlearn/ui";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminSession } from "@/app/(admin)/context/admin-session";
import {
  type ContentDraft,
  createContent,
  deleteContent,
  fetchLessons,
  fetchSubjects,
  fetchTopics,
  reorderContent,
  transitionContent,
  updateContent,
} from "@/features/admin/api/content-api";
import { createQuiz } from "@/features/admin/api/editors-api";
import { DeleteContentButton } from "@/features/admin/review/DeleteContentButton";
import {
  TRANSITION_NOTICES,
  TransitionButtons,
} from "@/features/admin/review/TransitionButtons";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { StatusChip } from "@/features/admin/ui/StatusChip";
import { LoadingState } from "@/shared/components/LoadingState";
import { type ColumnItem, ContentColumn } from "./_components/ContentColumn";
import { ContentForm } from "./_components/ContentForm";
import { CurriculumFilters } from "./_components/CurriculumFilters";
import {
  type BranchCounts,
  filterCurriculum,
  mergeShownOrder,
} from "./_components/curriculum-filter";
import { LessonEditForm } from "./_components/LessonEditForm";
import { LessonForm } from "./_components/LessonForm";
import { useCurriculumView } from "./_components/use-curriculum-view";

type DialogState =
  | { kind: "closed" }
  | { kind: "create"; resource: ContentResourceName }
  | { kind: "edit"; resource: ContentResourceName };

export function CurriculumScreen() {
  const [subjects, setSubjects] = useState<AdminSubject[]>([]);
  const [topics, setTopics] = useState<AdminTopic[]>([]);
  const [lessons, setLessons] = useState<AdminLessonSummary[]>([]);

  const [view, updateView] = useCurriculumView();

  const [status, setStatus] = useState<
    "loading" | "waking" | "ready" | "error"
  >("loading");
  const [isBusy, setIsBusy] = useState(false);
  // Two channels: a success is a `role=status` banner, a failure a `role=alert` in the open form;
  // sharing one announced a stale success as an error on the next dialog.
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const [dialog, setDialog] = useState<DialogState>({ kind: "closed" });
  const { admin } = useAdminSession();

  function clearMessages() {
    setNotice(undefined);
    setError(undefined);
  }

  function openDialog(next: DialogState) {
    clearMessages();
    setDialog(next);
  }

  const load = useCallback(async () => {
    setStatus("loading");
    const [subjectResult, topicResult, lessonResult] = await Promise.all([
      fetchSubjects({ onColdStart: () => setStatus("waking") }),
      fetchTopics(),
      fetchLessons(),
    ]);

    if (!subjectResult.ok || !topicResult.ok || !lessonResult.ok) {
      setStatus("error");
      return;
    }

    setSubjects(subjectResult.data);
    setTopics(topicResult.data);
    setLessons(lessonResult.data);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(
    () => filterCurriculum({ subjects, topics, lessons }, view),
    [subjects, topics, lessons, view],
  );
  const selectedSubjectId = shown.subject?.id;
  const selectedTopicId = shown.topic?.id;
  const selectedLessonId = shown.lesson?.id;
  const selected = toSelectedRow(shown);

  const isFirstLoad =
    subjects.length === 0 && (status === "loading" || status === "waking");
  const newRowGrades: GradeLevelValue[] =
    view.classFilter === "all" ? [] : [view.classFilter];

  /** Turning it on drops a selection with no draft in it, which would otherwise stay listed. */
  function setDraftsOnly(isDraftsOnly: boolean) {
    if (!isDraftsOnly) {
      updateView({ isDraftsOnly });
      return;
    }
    const drafts = filterCurriculum(
      { subjects, topics, lessons },
      { classFilter: view.classFilter, isDraftsOnly },
    );
    const hasDraft = (
      row: { id: string; status: ContentStatusValue } | undefined,
      counts?: Map<string, BranchCounts>,
    ) =>
      row !== undefined &&
      (row.status === "draft" || (counts?.get(row.id)?.draftCount ?? 0) > 0);

    const keepsSubject = hasDraft(shown.subject, drafts.subjectCounts);
    const keepsTopic =
      keepsSubject && hasDraft(shown.topic, drafts.topicCounts);
    const keepsLesson = keepsTopic && hasDraft(shown.lesson);
    updateView({
      isDraftsOnly,
      subjectId: keepsSubject ? selectedSubjectId : undefined,
      topicId: keepsTopic ? selectedTopicId : undefined,
      lessonId: keepsLesson ? selectedLessonId : undefined,
    });
  }

  function emptyHint(noun: string, parent?: string) {
    if (isFirstLoad) return "Loading…";
    const scope =
      view.classFilter === "all"
        ? ""
        : ` for ${GRADE_LABELS[view.classFilter]}`;
    if (view.isDraftsOnly) return `No drafts here${scope}.`;
    return `No ${noun}${parent ? ` in this ${parent}` : ""}${scope} yet.`;
  }

  async function run(
    action: () => Promise<{ ok: boolean; error?: { message: string } }>,
    successNotice: string,
  ): Promise<boolean> {
    setIsBusy(true);
    clearMessages();

    const result = await action();
    if (!result.ok) {
      setError(result.error?.message ?? "That did not work.");
      setIsBusy(false);
      return false;
    }

    await load();
    setNotice(successNotice);
    setIsBusy(false);
    return true;
  }

  async function handleTransition(
    resource: ContentResourceName,
    id: string,
    to: ContentStatusValue,
  ) {
    setIsBusy(true);
    clearMessages();

    const result = await transitionContent(resource, id, to);
    if (!result.ok) {
      setError(result.error.message);
      await load();
      setIsBusy(false);
      return;
    }

    await load();
    setNotice(TRANSITION_NOTICES[to]);
    setIsBusy(false);
  }

  async function handleDelete({ resource, label, row }: SelectedRow) {
    const succeeded = await run(
      () => deleteContent(resource, row.id),
      `Deleted “${label}”.`,
    );
    if (!succeeded) return;

    updateView({
      lessonId: undefined,
      ...(resource === "lessons" ? {} : { topicId: undefined }),
      ...(resource === "subjects" ? { subjectId: undefined } : {}),
    });
  }

  async function handleReorder(
    resource: OrderableContentResourceName,
    siblings: { id: string }[],
    shownIds: string[],
    parentId: string | undefined,
    apply: (orderedIds: string[]) => void,
  ) {
    const orderedIds = mergeShownOrder(
      siblings.map((one) => one.id),
      shownIds,
    );
    apply(orderedIds);
    clearMessages();

    const result = await reorderContent(resource, orderedIds, parentId);
    if (!result.ok) {
      setError(`${result.error.message} Reloading the tree.`);
    }
    await load();
  }

  if (status === "error") {
    return (
      <ErrorState
        onRetry={() => {
          void load();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Curriculum"
        description="Publishing a row makes it visible to children immediately."
        actions={
          <>
            <Button asChild variant="ghost">
              <Link href={ADMIN_ROUTES.guide}>How this works</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={status === "loading" || status === "waking"}
              onClick={() => void load()}
            >
              Refresh
            </Button>
          </>
        }
      />

      {status === "waking" ? (
        <LoadingState label="Waking the API up…" isLabelVisible />
      ) : null}

      {notice ? (
        <p
          role="status"
          className="rounded-(--radius) border border-border bg-muted px-3 py-2 text-foreground text-sm"
        >
          {notice}
        </p>
      ) : null}

      {/* A transition or reorder failure has no form to render in. */}
      {error && dialog.kind === "closed" ? (
        <p
          role="alert"
          className="rounded-(--radius) border border-destructive bg-destructive/10 px-3 py-2 text-destructive text-sm"
        >
          {error}
        </p>
      ) : null}

      <CurriculumFilters
        classFilter={view.classFilter}
        isDraftsOnly={view.isDraftsOnly}
        draftCount={shown.draftCount}
        onClassChange={(classFilter) => updateView({ classFilter })}
        onDraftsOnlyChange={setDraftsOnly}
      />

      <div className="flex flex-col gap-4 lg:flex-row">
        <ContentColumn
          title="Subjects"
          items={shown.subjects.map((one) =>
            toColumnItem(one, shown.subjectCounts.get(one.id)),
          )}
          selectedId={selectedSubjectId}
          emptyHint={emptyHint("subjects")}
          onSelect={(subjectId) =>
            updateView({ subjectId, topicId: undefined, lessonId: undefined })
          }
          onCreate={() => openDialog({ kind: "create", resource: "subjects" })}
          onReorder={(orderedIds) =>
            void handleReorder(
              "subjects",
              subjects,
              orderedIds,
              undefined,
              (ids) => setSubjects(reorderLocally(subjects, ids)),
            )
          }
        />

        <ContentColumn
          title="Topics"
          items={shown.topics.map((one) =>
            toColumnItem(one, shown.topicCounts.get(one.id)),
          )}
          selectedId={selectedTopicId}
          isDisabled={selectedSubjectId === undefined}
          emptyHint={
            selectedSubjectId === undefined
              ? "Pick a subject."
              : emptyHint("topics", "subject")
          }
          onSelect={(topicId) => updateView({ topicId, lessonId: undefined })}
          onCreate={() => openDialog({ kind: "create", resource: "topics" })}
          onReorder={(orderedIds) =>
            void handleReorder(
              "topics",
              topics.filter((one) => one.subjectId === selectedSubjectId),
              orderedIds,
              selectedSubjectId,
              (ids) => setTopics(reorderWithinParent(topics, ids)),
            )
          }
        />

        <ContentColumn
          title="Lessons"
          items={shown.lessons.map((lesson) => ({
            id: lesson.id,
            label: lesson.title,
            status: lesson.status,
          }))}
          selectedId={selectedLessonId}
          isDisabled={selectedTopicId === undefined}
          emptyHint={
            selectedTopicId === undefined
              ? "Pick a topic."
              : emptyHint("lessons", "topic")
          }
          onSelect={(lessonId) => updateView({ lessonId })}
          onCreate={() => openDialog({ kind: "create", resource: "lessons" })}
          onReorder={(orderedIds) =>
            void handleReorder(
              "lessons",
              lessons.filter((one) => one.topicId === selectedTopicId),
              orderedIds,
              selectedTopicId,
              (ids) => setLessons(reorderWithinParent(lessons, ids)),
            )
          }
        />
      </div>

      {selected ? (
        <section className="flex flex-col gap-3 rounded-(--radius) border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-card-foreground text-sm">
                {selected.label}
              </h2>
              <StatusChip status={selected.row.status} />
              <span className="text-muted-foreground text-xs">
                {selected.row.gradeLevels
                  .map((grade) => GRADE_LABELS[grade])
                  .join(", ")}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              // Published rows refuse edits server-side (`isContentEditable`); disable rather than earn the 409.
              disabled={!isContentEditable(selected.row.status)}
              onClick={() =>
                openDialog({ kind: "edit", resource: selected.resource })
              }
            >
              Edit
            </Button>
          </div>

          {isContentEditable(selected.row.status) ? null : (
            <p className="text-muted-foreground text-xs">
              Published content cannot be edited. Move it back to draft first —
              children stop seeing it until you publish it again.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <TransitionButtons
              status={selected.row.status}
              isBusy={isBusy}
              onTransition={(to) =>
                void handleTransition(selected.resource, selected.row.id, to)
              }
            />
            <DeleteContentButton
              // Keyed so an answer for one row can never describe another.
              key={selected.row.id}
              resource={selected.resource}
              id={selected.row.id}
              itemLabel={`“${selected.label}”`}
              status={selected.row.status}
              isBusy={isBusy}
              onDelete={() => void handleDelete(selected)}
            />
          </div>

          {shown.lesson ? (
            <LessonPartLinks
              lesson={shown.lesson}
              isBusy={isBusy}
              onCreateQuiz={createQuizForShownLesson}
            />
          ) : null}

          <p className="text-muted-foreground text-xs">
            Last changed by {editorLabel(selected.row.updatedBy, admin?.id)} on{" "}
            {new Date(selected.row.updatedAt).toLocaleDateString("en-GB")}.
          </p>
        </section>
      ) : null}

      <Dialog
        open={dialog.kind !== "closed"}
        onOpenChange={(open) => {
          if (!open) setDialog({ kind: "closed" });
        }}
      >
        <DialogContent
          size={
            dialog.kind !== "closed" && dialog.resource === "lessons"
              ? "xl"
              : "lg"
          }
          closeLabel="Close"
          // A stray click outside, or Escape, would throw away everything typed.
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
        >
          {dialog.kind === "closed" ? null : (
            <>
              <DialogHeader gutter="inset">
                <DialogTitle>
                  {dialog.kind === "create" ? "New" : "Edit"}{" "}
                  {singular(dialog.resource)}
                </DialogTitle>
                <DialogDescription>
                  {dialog.kind === "create"
                    ? "Saved as a draft. Nothing is visible to children until it is published."
                    : "Status and position are changed outside this form."}
                </DialogDescription>
              </DialogHeader>

              {dialog.resource === "lessons" &&
              dialog.kind === "edit" &&
              selectedLessonId !== undefined ? (
                <LessonEditForm
                  lessonId={selectedLessonId}
                  topicId={selectedTopicId}
                  isBusy={isBusy}
                  error={error}
                  onCancel={() => setDialog({ kind: "closed" })}
                  onSubmit={(draft) =>
                    void submit(dialog, draft, selectedLessonId)
                  }
                />
              ) : dialog.resource === "lessons" ? (
                <LessonForm
                  defaultGradeLevels={newRowGrades}
                  topicId={selectedTopicId}
                  isBusy={isBusy}
                  error={error}
                  onCancel={() => setDialog({ kind: "closed" })}
                  onSubmit={(draft) =>
                    void submit(dialog, draft, selectedLessonId)
                  }
                />
              ) : (
                <ContentForm
                  defaultGradeLevels={newRowGrades}
                  resource={dialog.resource}
                  existing={
                    dialog.kind === "edit"
                      ? findRow(dialog.resource, {
                          subjects,
                          topics,
                          id: selected?.row.id,
                        })
                      : undefined
                  }
                  subjectId={selectedSubjectId}
                  subjects={subjects}
                  isBusy={isBusy}
                  error={error}
                  onCancel={() => setDialog({ kind: "closed" })}
                  onSubmit={(draft) =>
                    void submit(dialog, draft, selected?.row.id)
                  }
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  function createQuizForShownLesson() {
    if (shown.lesson) void createQuizFor(shown.lesson);
  }

  /** A saved row outside the class on screen vanishes from the list, so the banner says where it went. */
  function withClassHint(message: string, draft: ContentDraft): string {
    const { classFilter } = view;
    if (
      classFilter === "all" ||
      !Array.isArray(draft.gradeLevels) ||
      draft.gradeLevels.includes(classFilter)
    ) {
      return message;
    }
    return `${message} It is not in ${GRADE_LABELS[classFilter]}, so pick one of its classes above to see it.`;
  }

  async function createQuizFor(lesson: AdminLessonSummary) {
    setIsBusy(true);
    clearMessages();

    const created = await createQuiz(lesson.title);
    if (!created.ok) {
      setError(created.error.message);
      setIsBusy(false);
      return;
    }

    const linked = await updateContent("lessons", lesson.id, {
      quizId: created.data.id,
    });
    if (!linked.ok) {
      // The lesson changed in another tab between the check and the link.
      setError(
        `The quiz was created but could not be linked: ${linked.error.message}`,
      );
      setIsBusy(false);
      return;
    }

    await load();
    setNotice("Quiz created and linked. Add its questions next.");
    setIsBusy(false);
  }

  async function submit(
    state: DialogState,
    draft: ContentDraft,
    id: string | undefined,
  ) {
    if (state.kind === "closed") return;

    const succeeded =
      state.kind === "create"
        ? await run(
            () => createContent(state.resource, draft),
            withClassHint("Created as a draft.", draft),
          )
        : id === undefined
          ? false
          : await run(
              () => updateContent(state.resource, id, draft),
              withClassHint("Saved.", draft),
            );

    if (succeeded) setDialog({ kind: "closed" });
  }
}

type SelectedRow = {
  resource: ContentResourceName;
  label: string;
  row: {
    id: string;
    status: ContentStatusValue;
    gradeLevels: GradeLevelValue[];
    updatedBy: string | null;
    updatedAt: string;
  };
};

function toSelectedRow({
  subject,
  topic,
  lesson,
}: {
  subject?: AdminSubject;
  topic?: AdminTopic;
  lesson?: AdminLessonSummary;
}): SelectedRow | undefined {
  if (lesson) return { resource: "lessons", label: lesson.title, row: lesson };
  if (topic) return { resource: "topics", label: topic.name, row: topic };
  if (subject)
    return { resource: "subjects", label: subject.name, row: subject };
  return undefined;
}

function LessonPartLinks({
  lesson,
  isBusy,
  onCreateQuiz,
}: {
  lesson: AdminLessonSummary;
  isBusy: boolean;
  onCreateQuiz: () => void;
}) {
  // The server refuses the link on a published lesson, which would leave the new part belonging to nothing.
  const canAddParts = isContentEditable(lesson.status);
  const missingParts = [
    ...(lesson.activityId ? [] : ["an activity"]),
    ...(lesson.quizId ? [] : ["a quiz"]),
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline">
        <Link
          href={`/lesson/${lesson.id}?preview=1`}
          target="_blank"
          rel="noreferrer"
        >
          Preview
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link
          href={`/lesson/${lesson.id}?preview=1&lang=bn`}
          target="_blank"
          rel="noreferrer"
        >
          Preview in Bangla
        </Link>
      </Button>

      {lesson.quizId ? (
        <Button asChild variant="outline">
          <Link href={`${ADMIN_ROUTES.curriculum}/quiz/${lesson.quizId}`}>
            Edit quiz
          </Link>
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={isBusy || !canAddParts}
          onClick={onCreateQuiz}
        >
          Create quiz
        </Button>
      )}

      {lesson.activityId ? (
        <Button asChild variant="outline">
          <Link
            href={`${ADMIN_ROUTES.curriculum}/activity/${lesson.activityId}`}
          >
            Edit activity
          </Link>
        </Button>
      ) : !canAddParts ? (
        <Button type="button" variant="outline" disabled>
          New activity
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link
            href={`${ADMIN_ROUTES.curriculum}/activity/new?lessonId=${lesson.id}`}
          >
            New activity
          </Link>
        </Button>
      )}

      {missingParts.length > 0 ? (
        <p className="w-full text-muted-foreground text-xs">
          Still needs {missingParts.join(" and ")}. A lesson plays without the
          step, but every lesson should have both.
          {canAddParts
            ? null
            : ` Move the lesson back to draft to add ${missingParts.length === 1 ? "it" : "them"}.`}
        </p>
      ) : null}
    </div>
  );
}

/** The row stores an admin id and no endpoint resolves one to a name. */
function editorLabel(updatedBy: string | null, adminId: string | undefined) {
  if (updatedBy === null) return "a script";
  return updatedBy === adminId ? "you" : "another admin";
}

function toColumnItem(
  row: { id: string; name: string; status: ContentStatusValue },
  counts: BranchCounts | undefined,
): ColumnItem {
  return {
    id: row.id,
    label: row.name,
    status: row.status,
    detail: counts && describeCounts(counts),
  };
}

function describeCounts({ lessonCount, draftCount }: BranchCounts): string {
  const lessons = `${lessonCount} ${lessonCount === 1 ? "lesson" : "lessons"}`;
  if (draftCount === 0) return lessons;
  return `${lessons} · ${draftCount} ${draftCount === 1 ? "draft" : "drafts"}`;
}

function reorderLocally<TRow extends { id: string }>(
  rows: TRow[],
  orderedIds: string[],
): TRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return orderedIds
    .map((id) => byId.get(id))
    .filter((row): row is TRow => row !== undefined);
}

/** As above, for a list spanning several parents: named rows take the positions those rows already held. */
function reorderWithinParent<TRow extends { id: string }>(
  rows: TRow[],
  orderedIds: string[],
): TRow[] {
  const moved = reorderLocally(rows, orderedIds);
  let next = 0;
  return rows.map((row) => (orderedIds.includes(row.id) ? moved[next++] : row));
}

function findRow(
  resource: ContentResourceName,
  input: {
    subjects: AdminSubject[];
    topics: AdminTopic[];
    id?: string;
  },
): AdminSubject | AdminTopic | undefined {
  if (input.id === undefined) return undefined;
  if (resource === "subjects")
    return input.subjects.find((one) => one.id === input.id);
  if (resource === "topics")
    return input.topics.find((one) => one.id === input.id);
  return undefined;
}

function singular(resource: ContentResourceName): string {
  return resource.slice(0, -1);
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title="Curriculum" />
      <AdminEmptyState
        tone="error"
        icon={TriangleAlert}
        title="The curriculum could not be loaded."
        action={
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
