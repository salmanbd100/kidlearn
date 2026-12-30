import type {
  ChildProfileResponse,
  StudentHomeResponse,
} from "@kidlearn/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const content = vi.hoisted(() => ({ getHome: vi.fn() }));
const CHILD: ChildProfileResponse = vi.hoisted(() => ({
  id: "child_1",
  firstName: "Afra",
  age: 7,
  gradeLevel: "CLASS_1" as const,
  preferredLanguage: "en" as const,
  readAloud: false,
  avatarCharacterId: null,
  createdAt: "2026-07-01T00:00:00.000Z",
  stats: { stars: 3, coins: 8, badges: 1, currentStreak: 2 },
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/content/content-api", () => content);
vi.mock("@/shared/api/progress-api", () => ({
  getRewardsSummary: async () => ({ ok: false }),
}));
vi.mock("@/features/children/active-child", () => ({
  useActiveChild: () => ({ child: CHILD, avatars: [] }),
  useReadAloud: () => false,
}));

const { HomeScreen } = await import("./HomeScreen");

const subject = (
  slug: string,
  name: string,
  lessonsDone: number,
  lessonsTotal: number,
) => ({
  id: slug,
  slug,
  name,
  sortOrder: 0,
  palette: {},
  icon: "book" as const,
  mascot: null,
  lessonsDone,
  lessonsTotal,
});

const HOME: StudentHomeResponse = {
  subjects: [
    subject("bangla", "Bangla", 0, 0),
    subject("mathematics", "Mathematics", 1, 3),
    subject("english", "English", 2, 2),
  ],
  nextLesson: {
    id: "lesson_2",
    title: "Count 6 to 10",
    subjectId: "mathematics",
    completed: false,
    thumbnail: null,
    thumbnailEmoji: null,
  },
  hasStories: true,
};

function renderHome(result: unknown) {
  content.getHome.mockResolvedValue(result);
  return render(
    <Providers locale="en">
      <HomeScreen />
    </Providers>,
  );
}

describe("HomeScreen", () => {
  beforeEach(() => {
    resetI18nForTests();
    router.push.mockClear();
  });

  it("goes straight into the next lesson", async () => {
    renderHome({ ok: true, data: HOME });

    fireEvent.click(
      await screen.findByRole("button", { name: /Count 6 to 10/ }),
    );

    expect(router.push).toHaveBeenCalledWith("/lesson/lesson_2");
  });

  it("pictures the next lesson with its subject's character when it has no picture", async () => {
    const mascot = {
      id: "mascot_1",
      url: "/dev/dolphin.svg",
      kind: "image" as const,
    };
    renderHome({
      ok: true,
      data: {
        ...HOME,
        subjects: HOME.subjects.map((item) =>
          item.id === "mathematics" ? { ...item, mascot } : item,
        ),
      },
    });

    const card = await screen.findByRole("button", { name: /Count 6 to 10/ });

    expect(card.querySelector("img")?.getAttribute("src")).toContain(
      "dolphin.svg",
    );
  });

  it("does not ask for a pick when no subject has a lesson for the class", async () => {
    renderHome({
      ok: true,
      data: {
        subjects: [
          subject("bangla", "Bangla", 0, 0),
          subject("mathematics", "Mathematics", 0, 0),
        ],
        nextLesson: null,
        hasStories: false,
      },
    });

    expect(
      await screen.findByText("New lessons are coming soon!"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Pick a subject!")).toBeNull();
    expect(screen.getByText("Bangla")).toBeInTheDocument();
  });

  it("shows each subject's progress, and offers no way into an empty one", async () => {
    renderHome({ ok: true, data: HOME });

    expect(await screen.findByText("1 of 3 done")).toBeInTheDocument();
    expect(screen.getAllByTestId("finished-badge")).toHaveLength(1);
    expect(screen.getByText("Bangla")).toBeInTheDocument();
    expect(screen.getByText("Coming soon")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Bangla/ })).toBeNull();
  });

  it("draws the subjects for the child's own class", async () => {
    const pictureFor = async (
      gradeLevel: ChildProfileResponse["gradeLevel"],
    ) => {
      CHILD.gradeLevel = gradeLevel;
      const { container } = renderHome({ ok: true, data: HOME });
      await screen.findByText("1 of 3 done");
      const picture = container.querySelector("li svg")?.innerHTML;
      cleanup();
      return picture;
    };

    const classOne = await pictureFor("CLASS_1");
    const classTwo = await pictureFor("CLASS_2");
    CHILD.gradeLevel = "CLASS_1";

    expect(classOne).toBeDefined();
    expect(classTwo).not.toBe(classOne);
  });

  it("closes story time only when the server says there are no stories", async () => {
    renderHome({ ok: true, data: { ...HOME, hasStories: false } });

    await screen.findByText("1 of 3 done");
    expect(screen.getByText("Story Time")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Story Time/ })).toBeNull();
  });

  it("keeps story time open when the subjects cannot be read", async () => {
    renderHome({ ok: false, error: { code: "INTERNAL" } });

    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", { name: "Story Time" }),
    ).toBeInTheDocument();
  });

  it("opens a subject", async () => {
    renderHome({ ok: true, data: HOME });

    fireEvent.click(
      await screen.findByRole("button", { name: /^Go to Mathematics/ }),
    );

    expect(router.push).toHaveBeenCalledWith("/subject/mathematics");
  });

  it("lays four subjects out two by two, and six in threes", async () => {
    const six = ["a", "b", "c", "d", "e", "f"].map((slug) =>
      subject(slug, slug, 0, 1),
    );
    renderHome({ ok: true, data: { ...HOME, subjects: six.slice(0, 4) } });
    expect(await screen.findByRole("list")).not.toHaveClass("sm:grid-cols-3");
    cleanup();

    renderHome({ ok: true, data: { ...HOME, subjects: six } });
    expect(await screen.findByRole("list")).toHaveClass("sm:grid-cols-3");
  });

  it("switches player from the child's own picture", () => {
    renderHome({ ok: true, data: HOME });

    fireEvent.click(screen.getByRole("button", { name: "Switch player" }));

    expect(router.push).toHaveBeenCalledWith("/select-profile");
  });
});
