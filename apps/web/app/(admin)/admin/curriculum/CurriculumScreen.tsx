"use client";

import type {
  AdminLessonSummary,
  AdminSubject,
  AdminTopic,
  AdminWorld,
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
import { Sparkles, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminSession } from "@/app/(admin)/context/admin-session";
import { useAiCapabilities } from "@/app/(admin)/context/ai-capabilities";
import { GenerateOrAssistantAction } from "@/features/admin/ai/GenerateOrAssistantAction";
import {
  type ContentDraft,
  createContent,
  fetchLessons,
  fetchSubjects,
  fetchTopics,
  fetchWorlds,
  reorderContent,
  transitionContent,
  updateContent,
} from "@/features/admin/api/content-api";
import { createQuiz } from "@/features/admin/api/editors-api";
import { GenerateNarrationButton } from "@/features/admin/editors/GenerateNarrationButton";
import { TransitionButtons } from "@/features/admin/review/TransitionButtons";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { StatusChip } from "@/features/admin/ui/StatusChip";
import { LoadingState } from "@/shared/components/LoadingState";
import { type ColumnItem, ContentColumn } from "./_components/ContentColumn";
import { ContentForm } from "./_components/ContentForm";
import { GenerateLessonDialog } from "./_components/GenerateLessonDialog";
import { GenerateQuizButton } from "./_components/GenerateQuizButton";
import { LessonEditForm } from "./_components/LessonEditForm";
import { LessonForm } from "./_components/LessonForm";

type DialogState =
  | { kind: "closed" }
  | { kind: "create"; resource: ContentResourceName }
  | { kind: "edit"; resource: ContentResourceName };

export function CurriculumScreen() {
  const [worlds, setWorlds] = useState<AdminWorld[]>([]);
  const [subjects, setSubjects] = useState<AdminSubject[]>([]);
  const [topics, setTopics] = useState<AdminTopic[]>([]);
  const [lessons, setLessons] = useState<AdminLessonSummary[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>();
  const [selectedTopicId, setSelectedTopicId] = useState<string>();
  const [selectedLessonId, setSelectedLessonId] = useState<string>();
  const [selectedWorldId, setSelectedWorldId] = useState<string>();

  const [includeArchived, setIncludeArchived] = useState(false);
  const [status, setStatus] = useState<
    "loading" | "waking" | "ready" | "error"
  >("loading");
  const [isBusy, setIsBusy] = useState(false);
  // Two channels: a success is a `role=status` banner, a failure a `role=alert` in the open form;
  // sharing one announced a stale success as an error on the next dialog.
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const [dialog, setDialog] = useState<DialogState>({ kind: "closed" });
  // Not a `DialogState` variant: the generator has no row to edit, so folding it in would guard every `dialog.resource` read.
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const capabilities = useAiCapabilities();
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
    const options = { includeArchived };

    const [worldResult, subjectResult, topicResult, lessonResult] =
      await Promise.all([
        fetchWorlds({ ...options, onColdStart: () => setStatus("waking") }),
        fetchSubjects(options),
        fetchTopics(options),
        fetchLessons(options),
      ]);

    if (
      !worldResult.ok ||
      !subjectResult.ok ||
      !topicResult.ok ||
      !lessonResult.ok
    ) {
      setStatus("error");
      return;
    }

    setWorlds(worldResult.data);
    setSubjects(subjectResult.data);
    setTopics(topicResult.data);
    setLessons(lessonResult.data);
    setStatus("ready");
  }, [includeArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleTopics = useMemo(
    () => topics.filter((topic) => topic.subjectId === selectedSubjectId),
    [topics, selectedSubjectId],
  );

  const visibleLessons = useMemo(
    () => lessons.filter((lesson) => lesson.topicId === selectedTopicId),
    [lessons, selectedTopicId],
  );

  const selectedLesson =
    selectedWorldId === undefined
      ? lessons.find((lesson) => lesson.id === selectedLessonId)
      : undefined;

  const selected = useSelection({
    worlds,
    subjects,
    topics,
    lessons,
    selectedWorldId,
    selectedSubjectId,
    selectedTopicId,
    selectedLessonId,
  });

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
    hops: ContentStatusValue[],
  ) {
    setIsBusy(true);
    clearMessages();

    for (const to of hops) {
      const result = await transitionContent(resource, id, to);
      if (!result.ok) {
        setError(result.error.message);
        await load();
        setIsBusy(false);
        return;
      }
    }

    await load();
    setNotice(`Moved to ${hops[hops.length - 1].replace("_", " ")}.`);
    setIsBusy(false);
  }

  async function handleReorder(
    resource: OrderableContentResourceName,
    orderedIds: string[],
    parentId: string | undefined,
    apply: (orderedIds: string[]) => void,
  ) {
    apply(orderedIds);
    clearMessages();

    // `includeArchived` must match the dragged list: the server validates against the sibling set it selects.
    const result = await reorderContent(
      resource,
      orderedIds,
      parentId,
      includeArchived,
    );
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
              variant={includeArchived ? "default" : "outline"}
              aria-pressed={includeArchived}
              onClick={() => setIncludeArchived((current) => !current)}
            >
              {includeArchived ? "Hide archived" : "Show archived"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={status === "loading" || status === "waking"}
              onClick={() => void load()}
            >
              Refresh
            </Button>
            <GenerateOrAssistantAction
              capabilities={capabilities}
              task="lesson"
            >
              <Button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  clearMessages();
                  setIsGenerateOpen(true);
                }}
              >
                <Sparkles aria-hidden="true" className="size-4!" />
                Generate lesson
              </Button>
            </GenerateOrAssistantAction>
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

      <div className="flex flex-col gap-4 lg:flex-row">
        <ContentColumn
          title="Subjects"
          items={subjects.map(toColumnItem)}
          selectedId={selectedSubjectId}
          emptyHint="No subjects yet."
          onSelect={(id) => {
            setSelectedSubjectId(id);
            setSelectedTopicId(undefined);
            setSelectedLessonId(undefined);
            setSelectedWorldId(undefined);
          }}
          onCreate={() => openDialog({ kind: "create", resource: "subjects" })}
          onReorder={(orderedIds) =>
            void handleReorder("subjects", orderedIds, undefined, (ids) =>
              setSubjects(reorderLocally(subjects, ids)),
            )
          }
        />

        <ContentColumn
          title="Topics"
          items={visibleTopics.map(toColumnItem)}
          selectedId={selectedTopicId}
          isDisabled={selectedSubjectId === undefined}
          emptyHint={
            selectedSubjectId === undefined
              ? "Pick a subject."
              : "No topics in this subject yet."
          }
          onSelect={(id) => {
            setSelectedTopicId(id);
            setSelectedLessonId(undefined);
            setSelectedWorldId(undefined);
          }}
          onCreate={() => openDialog({ kind: "create", resource: "topics" })}
          onReorder={(orderedIds) =>
            void handleReorder("topics", orderedIds, selectedSubjectId, (ids) =>
              setTopics(reorderWithinParent(topics, ids)),
            )
          }
        />

        <ContentColumn
          title="Lessons"
          items={visibleLessons.map((lesson) => ({
            id: lesson.id,
            label: lesson.title,
            status: lesson.status,
          }))}
          selectedId={selectedLessonId}
          isDisabled={selectedTopicId === undefined}
          emptyHint={
            selectedTopicId === undefined
              ? "Pick a topic."
              : "No lessons in this topic yet."
          }
          onSelect={(id) => {
            setSelectedLessonId(id);
            setSelectedWorldId(undefined);
          }}
          onCreate={() => openDialog({ kind: "create", resource: "lessons" })}
          onReorder={(orderedIds) =>
            void handleReorder("lessons", orderedIds, selectedTopicId, (ids) =>
              setLessons(reorderWithinParent(lessons, ids)),
            )
          }
        />

        <ContentColumn
          title="Worlds"
          items={worlds.map(toColumnItem)}
          selectedId={selectedWorldId}
          emptyHint="No worlds yet."
          onSelect={(id) => {
            setSelectedWorldId(id);
            setSelectedLessonId(undefined);
          }}
          onCreate={() => openDialog({ kind: "create", resource: "worlds" })}
          // No `onReorder`: `World` has no `sortOrder`.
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
              {selected.row.gradeLevels ? (
                <span className="text-muted-foreground text-xs">
                  {selected.row.gradeLevels
                    .map((grade) => GRADE_LABELS[grade])
                    .join(", ")}
                </span>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              // In-review/approved/published rows refuse edits server-side (`isContentEditable`); disable rather than earn the 409.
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
              Content that is in review, approved or published cannot be edited.
              Move it back to draft first — a published row leaves students
              immediately, and the rewrite comes back through review.
            </p>
          )}

          <TransitionButtons
            status={selected.row.status}
            isBusy={isBusy}
            onTransition={(hops) =>
              void handleTransition(selected.resource, selected.row.id, hops)
            }
          />

          {selectedLesson ? (
            <LessonPartLinks
              lesson={selectedLesson}
              isBusy={isBusy}
              onCreateQuiz={() => void createQuizFor(selectedLesson)}
              onQuizGenerated={(message) => {
                void load();
                setError(undefined);
                setNotice(message);
              }}
              onQuizError={(message) => {
                setNotice(undefined);
                setError(message);
              }}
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
        <DialogContent size="lg" closeLabel="Close">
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
                  worlds={worlds}
                  isBusy={isBusy}
                  error={error}
                  onCancel={() => setDialog({ kind: "closed" })}
                  onSubmit={(draft) =>
                    void submit(dialog, draft, selectedLessonId)
                  }
                />
              ) : dialog.resource === "lessons" ? (
                <LessonForm
                  topicId={selectedTopicId}
                  worlds={worlds}
                  isBusy={isBusy}
                  error={error}
                  onCancel={() => setDialog({ kind: "closed" })}
                  onSubmit={(draft) =>
                    void submit(dialog, draft, selectedLessonId)
                  }
                />
              ) : (
                <ContentForm
                  resource={dialog.resource}
                  existing={
                    dialog.kind === "edit"
                      ? findRow(dialog.resource, {
                          worlds,
                          subjects,
                          topics,
                          id: selected?.row.id,
                        })
                      : undefined
                  }
                  subjectId={selectedSubjectId}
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

      {/* Generated content is a draft in the review queue, hence a notice and reload
          rather than a jump to an editor. */}
      <GenerateLessonDialog
        // Keyed on the selection: subject and topic are initial state.
        key={`${selectedSubjectId ?? ""}:${selectedTopicId ?? ""}`}
        isOpen={isGenerateOpen}
        onOpenChange={setIsGenerateOpen}
        subjects={subjects}
        topics={topics}
        worlds={worlds}
        subjectId={selectedSubjectId}
        topicId={selectedTopicId}
        onGenerated={(message) => {
          void load();
          setNotice(message);
        }}
      />
    </div>
  );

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
      // Only the pointer failed; the quiz exists in the quizzes list, so the recovery is pasting the id.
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
            `Created as a draft.`,
          )
        : id === undefined
          ? false
          : await run(() => updateContent(state.resource, id, draft), "Saved.");

    if (succeeded) setDialog({ kind: "closed" });
  }
}

type SelectedRow = {
  resource: ContentResourceName;
  label: string;
  row: {
    id: string;
    status: ContentStatusValue;
    /** Absent on a world, which serves every class. */
    gradeLevels?: GradeLevelValue[];
    updatedBy: string | null;
    updatedAt: string;
  };
};

function useSelection(input: {
  worlds: AdminWorld[];
  subjects: AdminSubject[];
  topics: AdminTopic[];
  lessons: AdminLessonSummary[];
  selectedWorldId?: string;
  selectedSubjectId?: string;
  selectedTopicId?: string;
  selectedLessonId?: string;
}): SelectedRow | undefined {
  return useMemo(() => {
    const world = input.worlds.find((one) => one.id === input.selectedWorldId);
    if (world) return { resource: "worlds", label: world.name, row: world };

    const lesson = input.lessons.find(
      (one) => one.id === input.selectedLessonId,
    );
    if (lesson)
      return { resource: "lessons", label: lesson.title, row: lesson };

    const topic = input.topics.find((one) => one.id === input.selectedTopicId);
    if (topic) return { resource: "topics", label: topic.name, row: topic };

    const subject = input.subjects.find(
      (one) => one.id === input.selectedSubjectId,
    );
    if (subject)
      return { resource: "subjects", label: subject.name, row: subject };

    return undefined;
  }, [input]);
}

function LessonPartLinks({
  lesson,
  isBusy,
  onCreateQuiz,
  onQuizGenerated,
  onQuizError,
}: {
  lesson: AdminLessonSummary;
  isBusy: boolean;
  onCreateQuiz: () => void;
  onQuizGenerated: (message: string) => void;
  onQuizError: (message: string) => void;
}) {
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
          disabled={isBusy}
          onClick={onCreateQuiz}
        >
          Create quiz
        </Button>
      )}

      {/* Creates the quiz itself when the lesson has none. */}
      <GenerateQuizButton
        lessonId={lesson.id}
        isBusy={isBusy}
        onGenerated={onQuizGenerated}
        onError={onQuizError}
      />

      {/* Beside the quiz generator: no id to narrate against until the lesson is saved. */}
      <GenerateNarrationButton
        entity="lesson"
        id={lesson.id}
        isBusy={isBusy}
        onGenerated={onQuizGenerated}
        onError={onQuizError}
      />

      {lesson.activityId ? (
        <Button asChild variant="outline">
          <Link
            href={`${ADMIN_ROUTES.curriculum}/activity/${lesson.activityId}`}
          >
            Edit activity
          </Link>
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
        </p>
      ) : null}
    </div>
  );
}

/** The row stores an admin id and no endpoint resolves one to a name. */
function editorLabel(updatedBy: string | null, adminId: string | undefined) {
  if (updatedBy === null) return "a seed";
  return updatedBy === adminId ? "you" : "another admin";
}

function toColumnItem(row: {
  id: string;
  name: string;
  status: ContentStatusValue;
}): ColumnItem {
  return { id: row.id, label: row.name, status: row.status };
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
    worlds: AdminWorld[];
    subjects: AdminSubject[];
    topics: AdminTopic[];
    id?: string;
  },
): AdminWorld | AdminSubject | AdminTopic | undefined {
  if (input.id === undefined) return undefined;
  if (resource === "worlds")
    return input.worlds.find((one) => one.id === input.id);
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
