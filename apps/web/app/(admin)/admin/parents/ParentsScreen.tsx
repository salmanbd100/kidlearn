"use client";

import type { AdminParent } from "@kidlearn/types";
import { Button, Input, Label } from "@kidlearn/ui";
import { Search, TriangleAlert, Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useParentPages } from "@/features/admin/parents/use-parent-pages";
import { AdminEmptyState } from "@/features/admin/ui/AdminEmptyState";
import { AdminPageHeader } from "@/features/admin/ui/AdminPageHeader";
import { GRADE_LABELS } from "@/features/admin/ui/admin-labels";
import { LoadingState } from "@/shared/components/LoadingState";

export function ParentsScreen() {
  const [draft, setDraft] = useState("");
  // Submitted, not live: a request per keystroke would send half-typed names.
  const [search, setSearch] = useState("");
  const {
    parents,
    total,
    status,
    hasMore,
    isLoadingMore,
    hasMoreFailed,
    loadMore,
    reload,
  } = useParentPages(search);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSearch(draft.trim());
  }

  function clearSearch() {
    setDraft("");
    setSearch("");
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Parents"
        description="Every parent account and the children on it, newest first."
      />

      <search>
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-2"
        >
          <div className="flex w-full max-w-sm flex-col gap-1.5">
            <Label htmlFor="parent-search">Name, email or child’s name</Label>
            <Input
              id="parent-search"
              type="search"
              size="sm"
              maxLength={100}
              autoComplete="off"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <Button type="submit" variant="outline">
            <Search aria-hidden="true" className="size-4!" />
            Search
          </Button>
          {search === "" ? null : (
            <Button type="button" variant="ghost" onClick={clearSearch}>
              Clear
            </Button>
          )}
        </form>
      </search>

      {status === "loading" ? <LoadingState label="Loading parents…" /> : null}

      {status === "error" ? (
        <AdminEmptyState
          tone="error"
          icon={TriangleAlert}
          title="The parents list could not be loaded."
          action={
            <Button type="button" variant="outline" size="sm" onClick={reload}>
              Try again
            </Button>
          }
        />
      ) : null}

      {status === "ready" && parents.length === 0 ? (
        <AdminEmptyState
          icon={Users}
          title={
            search === ""
              ? "No parent has signed up yet."
              : `No parent or child matches “${search}”.`
          }
        />
      ) : null}

      {status === "ready" && parents.length > 0 ? (
        <>
          <p role="status" className="text-muted-foreground text-sm">
            Showing {parents.length} of {total}
          </p>
          <ul className="divide-y divide-border rounded-(--radius) border border-border bg-card shadow-xs">
            {parents.map((parent) => (
              <ParentRow key={parent.id} parent={parent} />
            ))}
          </ul>
        </>
      ) : null}

      {status === "ready" && hasMoreFailed ? (
        <p role="alert" className="text-center text-destructive text-sm">
          The next parents could not be loaded. Try again.
        </p>
      ) : null}

      {status === "ready" && hasMore ? (
        <Button
          type="button"
          variant="outline"
          className="self-center"
          isLoading={isLoadingMore}
          onClick={() => void loadMore()}
        >
          Show more parents
        </Button>
      ) : null}
    </div>
  );
}

function ParentRow({ parent }: { parent: AdminParent }) {
  return (
    <li className="grid gap-3 p-4 md:grid-cols-2 md:gap-6">
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="break-words font-medium text-card-foreground text-sm">
          {parent.name ?? "No name given"}
        </p>
        <p className="break-all text-muted-foreground text-sm">
          {parent.email}
        </p>
        <p className="text-muted-foreground text-xs">
          Joined {new Date(parent.joinedAt).toLocaleDateString("en-GB")}
        </p>
        {parent.signUpSource || parent.signUpCampaign ? (
          <p className="break-all text-muted-foreground text-xs">
            Came from{" "}
            {[parent.signUpSource, parent.signUpCampaign]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>
      <Children parent={parent} />
    </li>
  );
}

function Children({ parent }: { parent: AdminParent }) {
  if (parent.childCount === 0) {
    return <p className="text-muted-foreground text-sm">No children added.</p>;
  }
  if (!parent.hasCurrentConsent) {
    return (
      <p className="text-muted-foreground text-sm">
        {parent.childCount === 1 ? "1 child" : `${parent.childCount} children`},
        hidden until this parent accepts the current permission text.
      </p>
    );
  }
  return (
    <ul className="flex flex-wrap content-start gap-2">
      {parent.children.map((child) => (
        <li
          key={child.id}
          className="rounded-(--radius-sm) border border-border bg-muted px-2.5 py-1 text-foreground text-sm"
        >
          {child.firstName} · {GRADE_LABELS[child.gradeLevel]}
        </li>
      ))}
    </ul>
  );
}
