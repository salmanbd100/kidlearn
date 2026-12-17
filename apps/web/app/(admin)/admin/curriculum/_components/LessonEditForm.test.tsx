import type { AdminLesson } from "@kidlearn/types";
import { validExplainerWithoutMedia } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LessonEditForm } from "./LessonEditForm";

const api = vi.hoisted(() => ({ fetchLesson: vi.fn() }));
vi.mock("@/features/admin/api/content-api", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/admin/api/content-api")
  >("@/features/admin/api/content-api");
  return { ...actual, fetchLesson: api.fetchLesson };
});

const LESSON: AdminLesson = {
  id: "dddddddd-0000-4000-8000-000000000001",
  slug: "count-on",
  title: "Counting on",
  status: "draft",
  topicId: "cccccccc-0000-4000-8000-000000000001",
  worldId: "aaaaaaaa-0000-4000-8000-000000000001",
  gradeLevels: ["CLASS_1"],
  conceptsIntroduced: [],
  activityId: null,
  quizId: null,
  sortOrder: 0,
  explainer: validExplainerWithoutMedia,
  translations: {
    en: { title: "Counting on", introScript: "Let's count!" },
    bn: { title: "গুনে এগোই", introScript: "চলো গুনি!" },
  },
  updatedBy: null,
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
};

function renderForm() {
  render(
    <LessonEditForm
      lessonId={LESSON.id}
      worlds={[]}
      isBusy={false}
      onSubmit={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
}

beforeEach(() => {
  // The explainer's media pickers list the library; an empty one is enough here.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ data: [] })),
  );
  api.fetchLesson.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LessonEditForm", () => {
  it("reads the whole lesson before the form opens", async () => {
    api.fetchLesson.mockResolvedValue({ ok: true, data: LESSON });
    renderForm();

    expect(screen.queryByLabelText("Slug")).toBeNull();
    expect(await screen.findByLabelText("Slug")).toHaveValue("count-on");
    expect(api.fetchLesson).toHaveBeenCalledWith(LESSON.id);
    expect(
      screen.getAllByDisplayValue(
        validExplainerWithoutMedia.cards[0]?.title.en ?? "",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("says so, rather than opening an empty form, when the lesson cannot be read", async () => {
    api.fetchLesson.mockResolvedValue({
      ok: false,
      error: { code: "INTERNAL", message: "boom" },
    });
    renderForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That lesson could not be loaded",
    );
    expect(screen.queryByLabelText("Slug")).toBeNull();
  });
});
