import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchSubjects: vi.fn(),
  fetchTopics: vi.fn(),
  fetchLessons: vi.fn(),
  createContent: vi.fn(),
  updateContent: vi.fn(),
  transitionContent: vi.fn(),
  reorderContent: vi.fn(),
  fetchDeleteImpact: vi.fn(),
  deleteContent: vi.fn(),
}));

vi.mock("@/features/admin/api/content-api", () => api);
vi.mock("@/app/(admin)/context/admin-session", () => ({
  useAdminSession: () => ({ admin: { id: "admin-me" } }),
}));

const { CurriculumScreen } = await import("./CurriculumScreen");
const { ADMIN_ROUTES } = await import("@/features/admin/shell/admin-routes");

const SUBJECT = {
  id: "bbbbbbbb-0000-4000-8000-000000000001",
  slug: "letters",
  palette: { primary: "#2E7D32", secondary: "#A5D6A7" },
  icon: "bangla" as const,
  mascotAssetId: null,
  mascotImageUrl: null,
  name: "Letters",
  status: "draft" as const,
  gradeLevels: ["CLASS_2" as const],
  translations: { en: "Letters", bn: "অক্ষর" },
  sortOrder: 0,
  updatedBy: null,
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
};

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (message: string) => ({
  ok: false as const,
  error: { message, code: "CONFLICT" },
});

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchSubjects.mockResolvedValue(ok([SUBJECT]));
  api.fetchTopics.mockResolvedValue(ok([]));
  api.fetchLessons.mockResolvedValue(ok([]));
});

async function renderScreen() {
  render(<CurriculumScreen />);
  await screen.findByRole("button", { name: /^Letters/ });
}

function banner(): HTMLElement | undefined {
  return screen
    .queryAllByRole("status")
    .find((element) => (element.textContent ?? "").trim() !== "");
}

function newIn(column: string) {
  const heading = screen.getByRole("heading", { name: column });
  const section = heading.closest("section");
  if (!section) throw new Error(`no section for ${column}`);
  return within(section).getByRole("button", { name: "New" });
}

function fillSubjectForm() {
  fireEvent.change(screen.getByLabelText("Slug"), {
    target: { value: "numbers" },
  });
  fireEvent.change(screen.getByLabelText("Internal name"), {
    target: { value: "Numbers" },
  });
  fireEvent.change(screen.getByLabelText("Name a child sees (English)"), {
    target: { value: "Numbers" },
  });
  fireEvent.change(screen.getByLabelText("Name a child sees (Bangla)"), {
    target: { value: "সংখ্যা" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Class 2" }));
  fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
}

describe("editing a published row", () => {
  /** The button must agree with the server, which 409s a `PATCH` on a published row. */
  async function renderWithStatus(status: string) {
    api.fetchSubjects.mockResolvedValue(ok([{ ...SUBJECT, status }]));
    await renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /^Letters/ }));
  }

  it("disables Edit and says how to proceed", async () => {
    await renderWithStatus("published");

    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
    expect(screen.getByText(/cannot be edited/)).toBeInTheDocument();
  });

  it("leaves Edit enabled at draft", async () => {
    await renderWithStatus("draft");

    expect(screen.getByRole("button", { name: "Edit" })).toBeEnabled();
    expect(screen.queryByText(/cannot be edited/)).not.toBeInTheDocument();
  });

  it("offers Back to draft, so the refusal has a way out on screen", async () => {
    // The hint tells an admin to move it back; if `published → draft` left the matrix it would describe a missing action.
    await renderWithStatus("published");

    expect(screen.getByRole("button", { name: /draft/i })).toBeInTheDocument();
  });
});

describe("CurriculumScreen messages", () => {
  it("reports a success as a status banner, not an alert", async () => {
    api.createContent.mockResolvedValue(ok({}));
    await renderScreen();

    fireEvent.click(newIn("Subjects"));
    fillSubjectForm();

    await waitFor(() => {
      expect(banner()).toHaveTextContent("Created as a draft.");
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not carry a success message into the next form", async () => {
    api.createContent.mockResolvedValue(ok({}));
    await renderScreen();

    fireEvent.click(newIn("Subjects"));
    fillSubjectForm();
    await waitFor(() => expect(banner()).toBeDefined());

    fireEvent.click(newIn("Subjects"));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(banner()).toBeUndefined();
  });

  it("keeps a failed create in the form, as an alert", async () => {
    api.createContent.mockResolvedValue(fail("That slug is taken."));
    await renderScreen();

    fireEvent.click(newIn("Subjects"));
    fillSubjectForm();

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "That slug is taken.",
      );
    });
    expect(banner()).toBeUndefined();
    // Still open, so the admin can correct it rather than retype the lot.
    expect(screen.getByLabelText("Internal name")).toBeInTheDocument();
  });

  it("shows a failed transition as an alert on the screen itself", async () => {
    api.transitionContent.mockResolvedValue(fail("Invalid status transition"));
    await renderScreen();

    fireEvent.click(screen.getByRole("button", { name: /^Letters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid status transition",
      );
    });
  });

  it("reports a successful transition as a status banner", async () => {
    api.transitionContent.mockResolvedValue(ok({}));
    await renderScreen();

    fireEvent.click(screen.getByRole("button", { name: /^Letters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() => {
      expect(banner()).toHaveTextContent("Published.");
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("deleting a row", () => {
  async function confirmDelete() {
    api.fetchDeleteImpact.mockResolvedValue(
      ok({ topicCount: 0, lessonCount: 0, childCount: 0 }),
    );
    await renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /^Letters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirm = screen.getByRole("button", { name: "Delete for good" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
  }

  it("deletes the selected row, closes its panel and says so", async () => {
    api.deleteContent.mockResolvedValue(ok({ id: SUBJECT.id }));
    await confirmDelete();

    await waitFor(() =>
      expect(banner()).toHaveTextContent("Deleted “Letters”."),
    );
    expect(api.deleteContent).toHaveBeenCalledExactlyOnceWith(
      "subjects",
      SUBJECT.id,
    );
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  it("keeps the row selected when the server refuses", async () => {
    api.deleteContent.mockResolvedValue(fail("The server is busy."));
    await confirmDelete();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The server is busy.",
    );
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });
});

describe("the detail panel", () => {
  it.each([
    [null, "a script"],
    ["admin-me", "you"],
    ["admin-other", "another admin"],
  ])(
    "names the last editor of %s as %s, never an id",
    async (updatedBy, label) => {
      api.fetchSubjects.mockResolvedValue(ok([{ ...SUBJECT, updatedBy }]));
      await renderScreen();
      fireEvent.click(screen.getByRole("button", { name: /^Letters/ }));

      expect(
        screen.getByText(new RegExp(`Last changed by ${label} on`)),
      ).toBeInTheDocument();
      expect(screen.getByText("Class 2")).toBeInTheDocument();
    },
  );

  it("links a lesson's parts to the lesson and previews both languages", async () => {
    const audit = {
      sortOrder: 0,
      updatedBy: null,
      updatedAt: SUBJECT.updatedAt,
    };
    api.fetchTopics.mockResolvedValue(
      ok([
        { ...SUBJECT, id: "topic-1", subjectId: SUBJECT.id, name: "Sounds" },
      ]),
    );
    api.fetchLessons.mockResolvedValue(
      ok([
        {
          ...audit,
          id: "lesson-1",
          topicId: "topic-1",
          title: "The letter A",
          status: "draft",
          gradeLevels: ["CLASS_1"],
          activityId: null,
          quizId: "quiz-1",
        },
      ]),
    );
    await renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /^Letters/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Sounds/ }));
    fireEvent.click(screen.getByRole("button", { name: /^The letter A/ }));

    expect(screen.getByRole("link", { name: "New activity" })).toHaveAttribute(
      "href",
      `${ADMIN_ROUTES.curriculum}/activity/new?lessonId=lesson-1`,
    );
    expect(
      screen.getByRole("link", { name: "Preview in Bangla" }),
    ).toHaveAttribute("href", "/lesson/lesson-1?preview=1&lang=bn");
    expect(screen.getByText(/Still needs an activity\./)).toBeInTheDocument();
  });
});

describe("CurriculumScreen header", () => {
  it("links to the curriculum guide", async () => {
    await renderScreen();

    expect(
      screen.getByRole("link", { name: "How this works" }),
    ).toHaveAttribute("href", ADMIN_ROUTES.guide);
  });
});
