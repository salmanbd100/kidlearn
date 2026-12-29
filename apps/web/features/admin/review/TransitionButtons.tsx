"use client";

import { type ContentStatusValue, nextContentStatuses } from "@kidlearn/types";
import { Button } from "@kidlearn/ui";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";

const ACTIONS: Record<
  ContentStatusValue,
  { label: string; variant: "default" | "outline" | "ghost" }
> = {
  in_review: { label: "Submit for review", variant: "default" },
  approved: { label: "Approve", variant: "default" },
  rejected: { label: "Reject", variant: "outline" },
  published: { label: "Publish", variant: "default" },
  draft: { label: "Back to draft", variant: "outline" },
  archived: { label: "Archive", variant: "ghost" },
};

/** `approved → published` on an `in_review` row is one button: approving then publishing is one intention. */
const CHAINED_PUBLISH: ContentStatusValue[] = ["approved", "published"];

export interface TransitionButtonsProps {
  status: ContentStatusValue;
  /** What the archive confirmation calls the row: `“Plants”`, or `this activity` for one with no name. */
  itemLabel: string;
  isBusy: boolean;
  onTransition: (hops: ContentStatusValue[]) => void;
}

export function TransitionButtons({
  status,
  itemLabel,
  isBusy,
  onTransition,
}: TransitionButtonsProps) {
  const legal = nextContentStatuses(status);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {legal.map((to) =>
        to === "archived" ? (
          <ConfirmButton
            key={to}
            variant={ACTIONS[to].variant}
            disabled={isBusy}
            title={`Archive ${itemLabel}?`}
            description={
              status === "published"
                ? "Children stop seeing it straight away. Nothing is deleted: you can move it back to draft later, but it must be reviewed again before children see it."
                : "It leaves the working lists. Nothing is deleted: you can move it back to draft later."
            }
            confirmLabel="Archive"
            onConfirm={() => onTransition([to])}
          >
            {ACTIONS[to].label}
          </ConfirmButton>
        ) : (
          <Button
            key={to}
            type="button"
            variant={ACTIONS[to].variant}
            disabled={isBusy}
            onClick={() => onTransition([to])}
          >
            {ACTIONS[to].label}
          </Button>
        ),
      )}

      {status === "in_review" ? (
        <Button
          type="button"
          variant="default"
          disabled={isBusy}
          onClick={() => onTransition(CHAINED_PUBLISH)}
        >
          Approve &amp; publish
        </Button>
      ) : null}
    </div>
  );
}
