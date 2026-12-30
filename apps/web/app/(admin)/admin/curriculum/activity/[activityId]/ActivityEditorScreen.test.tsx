import { type AdminActivity, validDragDropTextOnly } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";

const api = vi.hoisted(() => ({
  fetchActivity: vi.fn(),
  updateActivity: vi.fn(),
  transitionEditorContent: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: api.push }) }));
vi.mock("@/features/admin/api/editors-api", () => api);
vi.mock("@/features/activities/ActivityEngine", () => ({
  ActivityEngine: () => null,
}));

const { ActivityEditorScreen } = await import("./ActivityEditorScreen");

const ACTIVITY = {
  id: "activity-1",
  type: "drag_drop",
  status: "draft",
  definition: validDragDropTextOnly,
  updatedAt: "2026-12-28T00:00:00.000Z",
} as AdminActivity; // Cast: the screen reads only these fields.

const instruction = () => screen.getByLabelText("Instruction (English)");
const publish = () => screen.getByRole("button", { name: "Publish" });

beforeEach(async () => {
  vi.clearAllMocks();
  api.fetchActivity.mockResolvedValue({ ok: true, data: ACTIVITY });
  render(<ActivityEditorScreen activityId="activity-1" />);
  await screen.findByRole("button", { name: "Publish" });
});

it("does not publish over unsaved edits", async () => {
  expect(publish()).toBeEnabled();
  const saved = (instruction() as HTMLInputElement).value;

  fireEvent.change(instruction(), { target: { value: "Sort the words" } });
  expect(publish()).toBeDisabled();
  expect(screen.getByText(/Save your changes before/)).toBeInTheDocument();

  fireEvent.change(instruction(), { target: { value: saved } });
  expect(publish()).toBeEnabled();
});

it("can publish again once the edits are saved", async () => {
  fireEvent.change(instruction(), { target: { value: "Sort the words" } });
  api.updateActivity.mockResolvedValue({ ok: true, data: {} });
  api.fetchActivity.mockResolvedValue({
    ok: true,
    data: {
      ...ACTIVITY,
      definition: {
        ...validDragDropTextOnly,
        instruction: {
          ...validDragDropTextOnly.instruction,
          en: "Sort the words",
        },
      },
      updatedAt: "2026-12-28T00:01:00.000Z",
    },
  });

  fireEvent.click(screen.getByRole("button", { name: "Save activity" }));

  await waitFor(() => expect(publish()).toBeEnabled());
  expect(instruction()).toHaveValue("Sort the words");
});

it("leaves for the curriculum on Cancel", () => {
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(api.push).toHaveBeenCalledExactlyOnceWith(ADMIN_ROUTES.curriculum);
});
