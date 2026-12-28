import type { WorldLessonResponse } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const content = vi.hoisted(() => ({ listWorldLessons: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/content/content-api", () => content);
vi.mock("@/features/children/active-child", () => ({
  useReadAloud: () => false,
}));

const { WorldScreen } = await import("./WorldScreen");

const LESSON: WorldLessonResponse = {
  id: "lesson_1",
  slug: "letter-a",
  title: "The Letter A",
  worldId: "world_jungle",
  sortOrder: 1,
  thumbnailUrl: null,
  durationEstimateSec: null,
  nameAudioUrl: null,
  progress: null,
  completed: false,
};

const JUNGLE = {
  id: "world_jungle",
  slug: "jungle",
  name: "Jungle World",
  palette: {},
  mascot: null,
};

function respondWith(world: typeof JUNGLE | undefined) {
  content.listWorldLessons.mockResolvedValue({
    ok: true,
    data: {
      world,
      topics: [
        {
          id: "topic_1",
          slug: "letters",
          name: "Letters",
          sortOrder: 1,
          lessons: [LESSON],
        },
      ],
    },
  });
}

function renderScreen() {
  render(
    <Providers locale="en">
      <WorldScreen worldId="world_jungle" />
    </Providers>,
  );
}

describe("WorldScreen", () => {
  beforeEach(() => resetI18nForTests());

  it("heads the lessons with the world's name", async () => {
    respondWith(JUNGLE);
    renderScreen();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Jungle World" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The Letter A")).toBeInTheDocument();
  });

  it("still lists the lessons when an older API sends no world", async () => {
    respondWith(undefined);
    renderScreen();

    expect(await screen.findByText("The Letter A")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });
});
