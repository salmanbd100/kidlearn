"use client";

import type {
  AdminStory,
  AdminStorySummary,
  ContentStatusValue,
} from "@kidlearn/types";
import { isContentEditable } from "@kidlearn/types";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@kidlearn/ui";
import { BookOpen, Pencil, Plus, TriangleAlert } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  type ContentDraft,
  createStory,
  deleteContent,
  fetchStories,
  fetchStory,
  transitionStory,
  updateStory,
} from "@/features/admin/api/content-api";
import { DeleteContentButton } from "@/features/admin/review/DeleteContentButton";
import {
  TRANSITION_NOTICES,
  TransitionButtons,
} from "@/features/admin/review/TransitionButtons";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { StatusChip } from "@/features/admin/ui/StatusChip";
import { LoadingState } from "@/shared/components/LoadingState";
import { StoryForm } from "./StoryForm";

type DialogState =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: "edit"; story: AdminStory };

export function StoriesScreen() {
  const [stories, setStories] = useState<AdminStorySummary[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [selectedId, setSelectedId] = useState<string>();
  const [story, setStory] = useState<AdminStory>();
  const [dialog, setDialog] = useState<DialogState>({ kind: "closed" });
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    const storyResult = await fetchStories();
    if (!storyResult.ok) {
      setStatus("error");
      return;
    }
    setStories(storyResult.data);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (selectedId === undefined) return;
    let isCurrent = true;
    setStory(undefined);
    void fetchStory(selectedId).then((result) => {
      if (!isCurrent) return;
      if (result.ok) setStory(result.data);
      else setError(result.error.message);
    });
    return () => {
      isCurrent = false;
    };
  }, [selectedId]);

  async function handleTransition(id: string, to: ContentStatusValue) {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result = await transitionStory(id, to);
    if (result.ok) setStory(result.data);
    await load();
    if (result.ok) setNotice(TRANSITION_NOTICES[to]);
    else setError(result.error.message);
    setIsBusy(false);
  }

  async function handleDelete(deleted: AdminStory) {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result = await deleteContent("stories", deleted.id);
    if (result.ok) {
      setSelectedId(undefined);
      setStory(undefined);
      setNotice(`Deleted “${deleted.translations.en}”.`);
    } else {
      setError(result.error.message);
    }
    await load();
    setIsBusy(false);
  }

  function openDialog(next: DialogState) {
    setNotice(undefined);
    setError(undefined);
    setDialog(next);
  }

  function closeDialog() {
    setError(undefined);
    setDialog({ kind: "closed" });
  }

  async function handleSubmit(body: ContentDraft) {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    const result =
      dialog.kind === "edit"
        ? await updateStory(dialog.story.id, body)
        : await createStory(body);
    if (result.ok) {
      setSelectedId(result.data.id);
      setStory(result.data);
      setDialog({ kind: "closed" });
      await load();
      setNotice(dialog.kind === "edit" ? "Saved." : "Created as a draft.");
    } else {
      setError(result.error.message);
    }
    setIsBusy(false);
  }

  if (status === "error") {
    return (
      <div className="flex flex-col gap-6">
        <AdminPageHeader title="Stories" />
        <AdminEmptyState
          tone="error"
          icon={TriangleAlert}
          title="The stories could not be loaded."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStatus("loading");
                void load();
              }}
            >
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Stories"
        description="Read a story in both languages, then publish it. Publishing makes it visible to children immediately."
        actions={
          <Button type="button" onClick={() => openDialog({ kind: "create" })}>
            <Plus aria-hidden="true" className="size-4!" />
            New story
          </Button>
        }
      />

      {notice ? (
        <p
          role="status"
          className="rounded-(--radius) border border-border bg-muted px-3 py-2 text-foreground text-sm"
        >
          {notice}
        </p>
      ) : null}

      {error && dialog.kind === "closed" ? (
        <p
          role="alert"
          className="rounded-(--radius) border border-destructive bg-destructive/10 px-3 py-2 text-destructive text-sm"
        >
          {error}
        </p>
      ) : null}

      {status === "loading" ? (
        <LoadingState label="Loading…" />
      ) : stories.length === 0 ? (
        <AdminEmptyState
          icon={BookOpen}
          title="No stories yet."
          description="Create one here, or write it with Claude Code and load it with pnpm content:load. Either way it starts as a draft."
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <ul className="flex flex-col gap-1 rounded-(--radius) border border-border bg-card p-2">
            {stories.map((one) => (
              <li key={one.id}>
                <button
                  type="button"
                  aria-pressed={one.id === selectedId}
                  onClick={() => {
                    setNotice(undefined);
                    setError(undefined);
                    setSelectedId(one.id);
                  }}
                  className={cn(
                    "focus-ring flex min-h-11 w-full flex-col gap-1 rounded-(--radius) px-3 py-2 text-left transition-colors",
                    one.id === selectedId ? "bg-primary/10" : "hover:bg-accent",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-medium text-foreground text-sm">
                      {one.title}
                    </span>
                    <StatusChip status={one.status} />
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {[
                      one.gradeLevels
                        .map((grade) => GRADE_LABELS[grade])
                        .join(", "),
                      `${one.pageCount} ${one.pageCount === 1 ? "page" : "pages"}`,
                    ].join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selectedId === undefined ? (
            <p className="rounded-(--radius) border border-border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
              Choose a story to read it.
            </p>
          ) : story === undefined ? (
            error ? null : (
              <LoadingState label="Loading…" />
            )
          ) : (
            <StoryDetail
              story={story}
              isBusy={isBusy}
              onEdit={() => openDialog({ kind: "edit", story })}
              onTransition={(to) => void handleTransition(story.id, to)}
              onDelete={() => void handleDelete(story)}
            />
          )}
        </div>
      )}

      <Dialog
        open={dialog.kind !== "closed"}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
      >
        <DialogContent
          size="xl"
          closeLabel="Close"
          // A stray click outside, or Escape, would throw away a whole story.
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
        >
          {dialog.kind === "closed" ? null : (
            <>
              <DialogHeader gutter="inset">
                <DialogTitle>
                  {dialog.kind === "create" ? "New story" : "Edit story"}
                </DialogTitle>
                <DialogDescription>
                  Saved as a draft. Children see it only once it is published.
                </DialogDescription>
              </DialogHeader>
              <StoryForm
                key={dialog.kind === "edit" ? dialog.story.id : "new"}
                existing={dialog.kind === "edit" ? dialog.story : undefined}
                isBusy={isBusy}
                error={error}
                onCancel={closeDialog}
                onSubmit={(body) => void handleSubmit(body)}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StoryDetail({
  story,
  isBusy,
  onEdit,
  onTransition,
  onDelete,
}: {
  story: AdminStory;
  isBusy: boolean;
  onEdit: () => void;
  onTransition: (to: ContentStatusValue) => void;
  onDelete: () => void;
}) {
  return (
    <section
      aria-label={story.title}
      className="flex min-w-0 flex-col gap-4 rounded-(--radius) border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-base text-card-foreground">
          {story.translations.en}
        </h2>
        <span lang="bn" className="text-card-foreground">
          {story.translations.bn}
        </span>
        <StatusChip status={story.status} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!isContentEditable(story.status) || isBusy}
          onClick={onEdit}
        >
          <Pencil aria-hidden="true" className="size-4!" />
          Edit
        </Button>
        <TransitionButtons
          status={story.status}
          isBusy={isBusy}
          onTransition={onTransition}
        />
        <DeleteContentButton
          key={story.id}
          resource="stories"
          id={story.id}
          itemLabel={`“${story.translations.en}”`}
          status={story.status}
          isBusy={isBusy}
          onDelete={onDelete}
        />
      </div>

      {isContentEditable(story.status) ? null : (
        <p className="text-muted-foreground text-xs">
          A published story cannot be edited. Move it back to draft first.
        </p>
      )}

      {story.coverImageUrl ? (
        <Image
          alt=""
          src={story.coverImageUrl}
          width={320}
          height={180}
          unoptimized
          className="max-h-40 w-auto self-start rounded-(--radius) border border-border"
        />
      ) : null}

      <ol className="flex flex-col gap-3">
        {story.pages.map((page) => (
          <li
            key={page.pageNumber}
            className="grid gap-3 rounded-(--radius) border border-border p-3 sm:grid-cols-[10rem_minmax(0,1fr)]"
          >
            {page.illustrationUrl ? (
              <Image
                alt=""
                src={page.illustrationUrl}
                width={320}
                height={180}
                unoptimized
                className="aspect-video w-full rounded-(--radius) object-contain"
              />
            ) : (
              <span className="flex aspect-video w-full items-center justify-center rounded-(--radius) bg-muted text-muted-foreground text-xs">
                No picture
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <span className="text-muted-foreground text-xs">
                Page {page.pageNumber}
              </span>
              <p className="text-foreground">{page.text.en}</p>
              <p lang="bn" className="text-foreground">
                {page.text.bn}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {story.moral.en || story.moral.bn ? (
        <div className="flex flex-col gap-1 text-sm">
          <h3 className="font-medium text-foreground">Moral</h3>
          <p className="text-muted-foreground">{story.moral.en}</p>
          <p lang="bn" className="text-muted-foreground">
            {story.moral.bn}
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-1 text-sm">
        <h3 className="font-medium text-foreground">Quiz</h3>
        {story.quiz.length === 0 ? (
          <p className="text-muted-foreground">
            No questions yet. Add some with Edit, so a child is asked about the
            story after reading it.
          </p>
        ) : (
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-muted-foreground">
            {story.quiz.map(({ prompt }) => (
              <li key={prompt.en}>
                {prompt.en} <span lang="bn">{prompt.bn}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
