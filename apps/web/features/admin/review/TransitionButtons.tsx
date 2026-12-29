"use client";

import { type ContentStatusValue, nextContentStatuses } from "@kidlearn/types";
import { Button } from "@kidlearn/ui";

const ACTIONS: Record<
  ContentStatusValue,
  { label: string; variant: "default" | "outline" }
> = {
  published: { label: "Publish", variant: "default" },
  draft: { label: "Back to draft", variant: "outline" },
};

export const TRANSITION_NOTICES: Record<ContentStatusValue, string> = {
  published: "Published.",
  draft: "Moved back to draft.",
};

export interface TransitionButtonsProps {
  status: ContentStatusValue;
  isBusy: boolean;
  onTransition: (to: ContentStatusValue) => void;
}

export function TransitionButtons({
  status,
  isBusy,
  onTransition,
}: TransitionButtonsProps) {
  return nextContentStatuses(status).map((to) => (
    <Button
      key={to}
      type="button"
      variant={ACTIONS[to].variant}
      disabled={isBusy}
      onClick={() => onTransition(to)}
    >
      {ACTIONS[to].label}
    </Button>
  ));
}
