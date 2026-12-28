"use client";

import type {
  AdminStory,
  AdminStorySummary,
  AdminWorld,
  ContentStatusValue,
} from "@kidlearn/types";
import { Button, cn } from "@kidlearn/ui";
import { BookOpen, TriangleAlert } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  fetchStories,
  fetchStory,
  fetchWorlds,
  transitionStory,
} from "@/features/admin/api/content-api";
import { TransitionButtons } from "@/features/admin/review/TransitionButtons";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { StatusChip } from "@/features/admin/ui/StatusChip";
import { LoadingState } from "@/shared/components/LoadingState";

export function StoriesScreen() {
  const [stories, setStories] = useState<AdminStorySummary[]>([]);
  const [worlds, setWorlds] = useState<AdminWorld[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [includeArchived, setIncludeArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [story, setStory] = useState<AdminStory>();
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    const [storyResult, worldResult] = await Promise.all([
      fetchStories({ includeArchived }),
      // Archived worlds included: a story keeps its world after the world is retired.
      fetchWorlds({ includeArchived: true }),
    ]);
    if (!storyResult.ok || !worldResult.ok) {
      setStatus("error");
      return;
    }
    setStories(storyResult.data);
    setWorlds(worldResult.data);
    setStatus("ready");
  }, [includeArchived]);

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

  /** Sequential: the second hop is only legal from the status the first wrote. */
  async function handleTransition(id: string, hops: ContentStatusValue[]) {
    setIsBusy(true);
    setNotice(undefined);
    setError(undefined);

    let failure: string | undefined;
    for (const to of hops) {
      const result = await transitionStory(id, to);
      if (!result.ok) {
        failure = result.error.message;
        break;
      }
      setStory(result.data);
    }

    await load();
    if (failure === undefined) {
      setNotice(`Moved to ${hops[hops.length - 1].replace("_", " ")}.`);
    } else {
      setError(failure);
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
          <Button
            type="button"
            variant={includeArchived ? "default" : "outline"}
            aria-pressed={includeArchived}
            onClick={() => setIncludeArchived((current) => !current)}
          >
            {includeArchived ? "Hide archived" : "Show archived"}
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

      {error ? (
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
          description="Write one with Claude Code and load it with pnpm content:load. It arrives here as a draft."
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
                      worlds.find((world) => world.id === one.worldId)?.name,
                      one.gradeLevels
                        .map((grade) => GRADE_LABELS[grade])
                        .join(", "),
                      `${one.pageCount} ${one.pageCount === 1 ? "page" : "pages"}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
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
              onTransition={(hops) => void handleTransition(story.id, hops)}
            />
          )}
        </div>
      )}
    </div>
  );
}

function StoryDetail({
  story,
  isBusy,
  onTransition,
}: {
  story: AdminStory;
  isBusy: boolean;
  onTransition: (hops: ContentStatusValue[]) => void;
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

      <TransitionButtons
        status={story.status}
        isBusy={isBusy}
        onTransition={onTransition}
      />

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
    </section>
  );
}
