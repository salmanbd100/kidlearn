import type { SubjectLessonResponse } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const content = vi.hoisted(() => ({ listSubjectLessons: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/content/content-api", () => content);
vi.mock("@/features/children/active-child", () => ({
  useReadAloud: () => false,
}));

const { SubjectScreen } = await import("./SubjectScreen");

const LESSON: SubjectLessonResponse = {
  id: "lesson_1",
  slug: "letter-a",
  title: "The Letter A",
  sortOrder: 1,
  thumbnailUrl: null,
  durationEstimateSec: null,
  nameAudioUrl: null,
  progress: null,
  completed: false,
  thumbnail: null,
  thumbnailEmoji: null,
};

const BANGLA = {
  id: "subject_bangla",
  slug: "bangla",
  name: "Bangla",
  sortOrder: 0,
  palette: {},
  icon: "bangla" as const,
  mascot: null,
};

function respondWith(lessons: SubjectLessonResponse[] = [LESSON]) {
  content.listSubjectLessons.mockResolvedValue({
    ok: true,
    data: {
      subject: BANGLA,
      topics: [
        {
          id: "topic_1",
          slug: "letters",
          name: "Letters",
          sortOrder: 1,
          lessons,
        },
      ],
    },
  });
}

function renderScreen() {
  render(
    <Providers locale="en">
      <SubjectScreen subjectId="subject_bangla" />
    </Providers>,
  );
}

describe("SubjectScreen", () => {
  beforeEach(() => resetI18nForTests());

  it("heads the lessons with the subject's name", async () => {
    respondWith();
    renderScreen();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bangla" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The Letter A")).toBeInTheDocument();
  });

  it("counts what is finished and points at only the first lesson left", async () => {
    respondWith([
      { ...LESSON, completed: true },
      { ...LESSON, id: "lesson_2", title: "The Letter B" },
      { ...LESSON, id: "lesson_3", title: "The Letter C" },
    ]);
    renderScreen();

    expect(await screen.findByText("1 of 3 done")).toBeInTheDocument();
    expect(screen.getAllByText("Done!")).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: /this one is next/ }),
    ).toHaveLength(1);
    expect(
      screen.getByRole("button", {
        name: "Play The Letter B — this one is next",
      }),
    ).toBeInTheDocument();
  });

  it("points at nothing once every lesson is finished", async () => {
    respondWith([{ ...LESSON, completed: true }]);
    renderScreen();

    expect(await screen.findByText("1 of 1 done")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /this one is next/ }),
    ).toBeNull();
  });

  it("closes the door quietly on a subject this child cannot open", async () => {
    content.listSubjectLessons.mockResolvedValue({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    renderScreen();

    expect(
      await screen.findByText("That subject is closed."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
