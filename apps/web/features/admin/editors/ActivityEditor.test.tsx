import {
  type ActivityDefinition,
  validDragDropTextOnly,
  validMatch,
} from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { MediaPickerProps } from "../media/MediaPicker";
import { ActivityEditor } from "./ActivityEditor";
import { draftFromActivity } from "./activity-draft";

vi.mock("@/features/activities/ActivityEngine", () => ({
  ActivityEngine: () => null,
}));
vi.mock("../media/MediaPicker", () => ({
  MediaPicker: ({ id }: MediaPickerProps) => <div data-testid={id} />,
}));

function renderEditor(definition: ActivityDefinition) {
  const onSubmit = vi.fn();
  render(
    <ActivityEditor
      initial={draftFromActivity(definition)}
      isBusy={false}
      isSaving={false}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
    />,
  );
  return onSubmit;
}

it("keeps the cursor in an Id field while it is typed in", () => {
  renderEditor(validDragDropTextOnly);
  const [id] = screen.getAllByLabelText("Id");
  id.focus();

  fireEvent.change(id, { target: { value: "renamed" } });

  expect(id).toBeInTheDocument();
  expect(id).toHaveFocus();
});

it("keeps every item's drop zone through renames, even past another item's id", () => {
  const onSubmit = renderEditor(validDragDropTextOnly);
  const { items, targets, correctMappings } = validDragDropTextOnly;
  const ids = screen.getAllByLabelText("Id");

  fireEvent.change(ids[0], { target: { value: items[1].id } });
  fireEvent.change(ids[0], { target: { value: "new-item" } });
  fireEvent.change(ids[items.length], { target: { value: targets[1].id } });
  fireEvent.change(ids[items.length], { target: { value: "new-zone" } });
  fireEvent.click(screen.getByRole("button", { name: "Save activity" }));

  const saved = onSubmit.mock.calls[0]?.[0].definition;
  expect(saved.correctMappings).toEqual(
    correctMappings.map(({ itemId, targetId }) => ({
      itemId: itemId === items[0].id ? "new-item" : itemId,
      targetId: targetId === targets[0].id ? "new-zone" : targetId,
    })),
  );
});

it("offers label audio for items but not for drop zones, which have none", () => {
  renderEditor(validDragDropTextOnly);

  expect(screen.getByTestId("items-0-audio-en")).toBeInTheDocument();
  expect(screen.queryByTestId("targets-0-audio-en")).toBeNull();
});

it("offers label audio on both sides of a match", () => {
  renderEditor(validMatch);

  expect(screen.getByTestId("leftSet-0-audio-en")).toBeInTheDocument();
  expect(screen.getByTestId("rightSet-0-audio-en")).toBeInTheDocument();
});
