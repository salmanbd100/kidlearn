import type {
  ContentStatusValue,
  DeletableContentResourceName,
  DeleteImpact,
} from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchDeleteImpact: vi.fn() }));
vi.mock("@/features/admin/api/content-api", () => api);

const { DeleteContentButton } = await import("./DeleteContentButton");

const NOTHING: DeleteImpact = { topicCount: 0, lessonCount: 0, childCount: 0 };

function openDialog(
  resource: DeletableContentResourceName = "lessons",
  status: ContentStatusValue = "draft",
) {
  const onDelete = vi.fn();
  render(
    <DeleteContentButton
      resource={resource}
      id="row-1"
      itemLabel="“Plants”"
      status={status}
      isBusy={false}
      onDelete={onDelete}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  return {
    onDelete,
    dialog: screen.getByRole("alertdialog", {
      name: "Delete “Plants” for good?",
    }),
    confirm: screen.getByRole("button", { name: "Delete for good" }),
  };
}

beforeEach(() => {
  api.fetchDeleteImpact.mockReset();
  api.fetchDeleteImpact.mockResolvedValue({ ok: true, data: NOTHING });
});

describe("DeleteContentButton", () => {
  it("deletes only after the impact is known and the dialog is confirmed", async () => {
    const { onDelete, confirm } = openDialog();

    expect(confirm).toBeDisabled();
    expect(api.fetchDeleteImpact).toHaveBeenCalledExactlyOnceWith(
      "lessons",
      "row-1",
    );
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(confirm);
    expect(onDelete).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("names what goes with a published subject and how many children lose progress", async () => {
    api.fetchDeleteImpact.mockResolvedValue({
      ok: true,
      data: { topicCount: 2, lessonCount: 1, childCount: 1 },
    });
    const { dialog } = openDialog("subjects", "published");

    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        "This also deletes its 2 topics and 1 lesson, with their quizzes and activities. Children stop seeing it straight away. The lesson progress and quiz answers of 1 child are erased too; stars and coins already earned stay. This cannot be undone.",
      ),
    );
  });

  it("leaves lessons out for a subject whose topics are empty", async () => {
    api.fetchDeleteImpact.mockResolvedValue({
      ok: true,
      data: { ...NOTHING, topicCount: 1 },
    });
    const { dialog } = openDialog("subjects");

    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        "This also deletes its 1 topic. No child has used it yet.",
      ),
    );
  });

  it("says when no child is affected", async () => {
    const { dialog } = openDialog("quizzes");

    await waitFor(() =>
      expect(dialog).toHaveTextContent("No child has used it yet."),
    );
  });

  it("says a badge is taken from the children who earned it", async () => {
    api.fetchDeleteImpact.mockResolvedValue({
      ok: true,
      data: { ...NOTHING, childCount: 3 },
    });
    const { dialog } = openDialog("badges");

    await waitFor(() =>
      expect(dialog).toHaveTextContent(
        "It is taken away from the 3 children who earned it.",
      ),
    );
  });

  it("cannot be confirmed when the check fails", async () => {
    api.fetchDeleteImpact.mockResolvedValue({
      ok: false,
      error: { code: "NETWORK", message: "The server did not answer." },
    });
    const { dialog, confirm } = openDialog();

    await waitFor(() =>
      expect(dialog).toHaveTextContent("The server did not answer."),
    );
    expect(confirm).toBeDisabled();
  });
});
