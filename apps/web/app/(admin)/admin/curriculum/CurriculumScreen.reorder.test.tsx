import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ContentColumnProps } from "./_components/ContentColumn";

const columns = vi.hoisted(() => new Map<string, ContentColumnProps>());
const api = vi.hoisted(() => ({
  fetchSubjects: vi.fn(),
  fetchTopics: vi.fn(),
  fetchLessons: vi.fn(),
  reorderContent: vi.fn(),
}));

vi.mock("@/features/admin/api/content-api", () => api);
vi.mock("@/app/(admin)/context/admin-session", () => ({
  useAdminSession: () => ({ admin: { id: "admin-me" } }),
}));
// jsdom has no layout for dnd-kit to drag over, so the drop is reported through the column's own prop.
vi.mock("./_components/ContentColumn", () => ({
  ContentColumn: (props: ContentColumnProps) => {
    columns.set(props.title, props);
    return null;
  },
}));

const { CurriculumScreen } = await import("./CurriculumScreen");

const ok = <T,>(data: T) => ({ ok: true as const, data });
const row = (id: string, grade: string, subjectId?: string) => ({
  id,
  name: id,
  status: "published",
  gradeLevels: [grade],
  updatedBy: null,
  updatedAt: "2026-08-01T00:00:00.000Z",
  subjectId,
});

it("sends the topics another class hides along with a reorder", async () => {
  window.sessionStorage.clear();
  api.fetchSubjects.mockResolvedValue(ok([row("maths", "CLASS_1")]));
  api.fetchTopics.mockResolvedValue(
    ok([
      row("a", "CLASS_1", "maths"),
      row("hidden", "CLASS_4", "maths"),
      row("b", "CLASS_1", "maths"),
      row("elsewhere", "CLASS_1", "bangla"),
    ]),
  );
  api.fetchLessons.mockResolvedValue(ok([]));
  api.reorderContent.mockResolvedValue(ok({ orderedIds: [] }));

  render(<CurriculumScreen />);
  await waitFor(() => expect(columns.get("Subjects")?.items).toHaveLength(1));
  act(() => columns.get("Subjects")?.onSelect("maths"));
  expect(columns.get("Topics")?.items.map((one) => one.id)).toEqual(["a", "b"]);

  await act(async () => columns.get("Topics")?.onReorder?.(["b", "a"]));

  expect(api.reorderContent).toHaveBeenCalledExactlyOnceWith(
    "topics",
    ["b", "hidden", "a"],
    "maths",
  );
});
