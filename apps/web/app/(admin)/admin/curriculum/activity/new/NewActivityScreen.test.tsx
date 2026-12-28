import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  createActivity: vi.fn(),
  updateActivity: vi.fn(),
  updateContent: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: api.replace, push: vi.fn() }),
}));
vi.mock("@/features/admin/api/editors-api", () => api);
vi.mock("@/features/admin/api/content-api", () => api);
vi.mock("@/features/admin/editors/ActivityEditor", () => ({
  ActivityEditor: ({
    error,
    onSubmit,
  }: {
    error?: string;
    onSubmit: (payload: unknown) => void;
  }) => (
    <>
      {error ? <p role="alert">{error}</p> : null}
      <button type="button" onClick={() => onSubmit({ type: "match" })}>
        Save
      </button>
    </>
  ),
}));

const { NewActivityScreen } = await import("./NewActivityScreen");

const save = () =>
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

describe("NewActivityScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.createActivity.mockResolvedValue({ ok: true, data: { id: "act-1" } });
    api.updateActivity.mockResolvedValue({ ok: true, data: { id: "act-1" } });
    api.updateContent.mockResolvedValue({ ok: true, data: {} });
  });

  it("links the new activity to the lesson it was opened from", async () => {
    render(<NewActivityScreen lessonId="lesson-1" />);
    save();

    await waitFor(() => expect(api.replace).toHaveBeenCalled());
    expect(api.updateContent).toHaveBeenCalledWith("lessons", "lesson-1", {
      activityId: "act-1",
    });
  });

  it("links nothing when opened on its own", async () => {
    render(<NewActivityScreen />);
    save();

    await waitFor(() => expect(api.replace).toHaveBeenCalled());
    expect(api.updateContent).not.toHaveBeenCalled();
  });

  it("does not create a second activity when a failed link is retried", async () => {
    api.updateContent.mockResolvedValueOnce({
      ok: false,
      error: { message: "Lesson is published" },
    });
    render(<NewActivityScreen lessonId="lesson-1" />);
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Lesson is published",
    );

    save();
    await waitFor(() => expect(api.replace).toHaveBeenCalled());
    expect(api.createActivity).toHaveBeenCalledTimes(1);
    expect(api.updateActivity).toHaveBeenCalledTimes(1);
  });
});
