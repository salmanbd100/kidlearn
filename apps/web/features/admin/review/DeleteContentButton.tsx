"use client";

import type {
  ContentStatusValue,
  DeletableContentResourceName,
  DeleteImpact,
} from "@kidlearn/types";
import { useRef, useState } from "react";
import { fetchDeleteImpact } from "@/features/admin/api/content-api";
import { ConfirmButton } from "@/features/admin/ui/ConfirmButton";

export interface DeleteContentButtonProps {
  resource: DeletableContentResourceName;
  id: string;
  /** What the dialog calls the row: `“Plants”`, or `this activity` for one with no name. */
  itemLabel: string;
  status: ContentStatusValue;
  isBusy: boolean;
  onDelete: () => void;
}

type Check =
  | { state: "loading" }
  | { state: "ready"; impact: DeleteImpact }
  | { state: "error"; message: string };

/** Deletes for good, so the dialog first asks the server what goes with the row and cannot be confirmed until it answers. */
export function DeleteContentButton({
  resource,
  id,
  itemLabel,
  status,
  isBusy,
  onDelete,
}: DeleteContentButtonProps) {
  const [check, setCheck] = useState<Check>({ state: "loading" });
  const latestCheck = useRef(0);

  async function readImpact() {
    latestCheck.current += 1;
    const thisCheck = latestCheck.current;
    setCheck({ state: "loading" });

    const result = await fetchDeleteImpact(resource, id);
    if (thisCheck !== latestCheck.current) return;
    setCheck(
      result.ok
        ? { state: "ready", impact: result.data }
        : { state: "error", message: result.error.message },
    );
  }

  return (
    <ConfirmButton
      variant="ghost"
      className="text-destructive"
      disabled={isBusy}
      title={`Delete ${itemLabel} for good?`}
      description={describeCheck(check, resource, status)}
      confirmLabel="Delete for good"
      isConfirmDisabled={check.state !== "ready"}
      onOpen={() => void readImpact()}
      onConfirm={onDelete}
    >
      Delete
    </ConfirmButton>
  );
}

function describeCheck(
  check: Check,
  resource: DeletableContentResourceName,
  status: ContentStatusValue,
): string {
  if (check.state === "loading") return "Checking what this would delete…";
  if (check.state === "error") {
    return `Could not check what this would delete: ${check.message} Close this and try again.`;
  }

  return [
    describeContents(resource, check.impact),
    status === "published" ? "Children stop seeing it straight away." : "",
    describeChildren(resource, check.impact.childCount),
    "This cannot be undone.",
  ]
    .filter(Boolean)
    .join(" ");
}

function describeContents(
  resource: DeletableContentResourceName,
  { topicCount, lessonCount }: DeleteImpact,
): string {
  const lessons = `${count(lessonCount, "lesson")}, with their quizzes and activities`;

  switch (resource) {
    case "subjects":
      return topicCount === 0
        ? "It has no topics."
        : lessonCount === 0
          ? `This also deletes its ${count(topicCount, "topic")}.`
          : `This also deletes its ${count(topicCount, "topic")} and ${lessons}.`;
    case "topics":
      return lessonCount === 0
        ? "It has no lessons."
        : `This also deletes its ${lessons}.`;
    case "lessons":
      return "This also deletes its cards and its quiz, and its activity unless another lesson uses it.";
    case "stories":
      return "This also deletes all its pages.";
    case "quizzes":
      return "This also deletes all its questions. A lesson that uses it stays, without a quiz.";
    case "activities":
      return "A lesson that uses it stays, without an activity.";
    case "badges":
      return "";
  }
}

function describeChildren(
  resource: DeletableContentResourceName,
  childCount: number,
): string {
  // Neither keeps anything of a child's that a delete would take.
  if (resource === "stories" || resource === "activities") return "";

  const children = count(childCount, "child", "children");
  if (resource === "badges") {
    return childCount === 0
      ? "No child has earned it yet."
      : `It is taken away from the ${children} who earned it.`;
  }
  if (childCount === 0) return "No child has used it yet.";

  const lost =
    resource === "quizzes"
      ? "quiz answers"
      : "lesson progress and quiz answers";
  return `The ${lost} of ${children} are erased too; stars and coins already earned stay.`;
}

function count(amount: number, one: string, many = `${one}s`): string {
  return `${amount} ${amount === 1 ? one : many}`;
}
