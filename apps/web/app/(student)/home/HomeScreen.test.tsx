import type {
  ChildProfileResponse,
  StudentHomeResponse,
} from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const content = vi.hoisted(() => ({ listWorlds: vi.fn() }));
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

const world = (slug: string, lessonsDone: number, lessonsTotal: number) => ({
  id: slug,
  slug,
  name: `${slug} world`,
  palette: {},
  mascot: null,
  lessonsDone,
  lessonsTotal,
});

const HOME: StudentHomeResponse = {
  worlds: [world("jungle", 0, 0), world("ocean", 1, 3), world("space", 2, 2)],
  nextLesson: {
    id: "lesson_2",
    title: "Count 6 to 10",
    worldId: "ocean",
    completed: false,
    thumbnail: null,
  },
  hasStories: true,
};

function renderHome(result: unknown) {
  content.listWorlds.mockResolvedValue(result);
  render(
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

  it("pictures the next lesson with its world's mascot when it has no picture", async () => {
    const mascot = {
      id: "mascot_1",
      url: "/dev/dolphin.svg",
      kind: "image" as const,
    };
    renderHome({
      ok: true,
      data: {
        ...HOME,
        worlds: HOME.worlds.map((item) =>
          item.id === "ocean" ? { ...item, mascot } : item,
        ),
      },
    });

    const card = await screen.findByRole("button", { name: /Count 6 to 10/ });

    expect(card.querySelector("img")?.getAttribute("src")).toContain(
      "dolphin.svg",
    );
  });

  it("does not ask for a pick when no world has a lesson for the class", async () => {
    renderHome({
      ok: true,
      data: {
        worlds: [world("jungle", 0, 0), world("ocean", 0, 0)],
        nextLesson: null,
        hasStories: false,
      },
    });

    expect(
      await screen.findByText("New worlds are coming soon!"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Pick a world!")).toBeNull();
    expect(screen.getByText("jungle world")).toBeInTheDocument();
  });

  it("shows each world's progress, and offers no way into an empty one", async () => {
    renderHome({ ok: true, data: HOME });

    expect(await screen.findByText("1 of 3 done")).toBeInTheDocument();
    expect(screen.getAllByTestId("finished-badge")).toHaveLength(1);
    expect(screen.getByText("jungle world")).toBeInTheDocument();
    expect(screen.getByText("Coming soon")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /jungle world/ })).toBeNull();
  });

  it("closes story time only when the server says there are no stories", async () => {
    renderHome({ ok: true, data: { ...HOME, hasStories: false } });

    await screen.findByText("1 of 3 done");
    expect(screen.getByText("Story Time")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Story Time/ })).toBeNull();
  });

  it("keeps story time open when the worlds cannot be read", async () => {
    renderHome({ ok: false, error: { code: "INTERNAL" } });

    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", { name: "Story Time" }),
    ).toBeInTheDocument();
  });

  it("still opens every world against an older API that sends no counts", async () => {
    const {
      lessonsDone: _done,
      lessonsTotal: _total,
      ...older
    } = world("ocean", 0, 0);
    renderHome({ ok: true, data: { worlds: [older] } });

    fireEvent.click(
      await screen.findByRole("button", { name: "Go to ocean world" }),
    );

    expect(router.push).toHaveBeenCalledWith("/world/ocean");
    expect(screen.queryByText("Coming soon")).toBeNull();
  });

  it("switches player from the child's own picture", () => {
    renderHome({ ok: true, data: HOME });

    fireEvent.click(screen.getByRole("button", { name: "Switch player" }));

    expect(router.push).toHaveBeenCalledWith("/select-profile");
  });
});
