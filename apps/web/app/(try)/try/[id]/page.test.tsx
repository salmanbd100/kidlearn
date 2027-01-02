import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useReadAloud } from "@/features/children/active-child";

const player = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock("@/features/lesson/LessonPlayer", () => ({
  LessonPlayer: (props: Record<string, unknown>) => {
    player.render(props);
    return <p>read-aloud {String(useReadAloud())}</p>;
  },
}));

const { default: TryLessonPage } = await import("./page");
const { default: TryLayout } = await import("../../layout");

async function open(query: Record<string, string> = {}) {
  const page = await TryLessonPage({
    params: Promise.resolve({ id: "lesson_1" }),
    searchParams: Promise.resolve(query),
  });
  return render(<TryLayout>{page}</TryLayout>);
}

describe("/try/[id] (FR-SITE-06)", () => {
  beforeEach(() => player.render.mockReset());

  it("plays the lesson as a sample, which records nothing, and leads back to its class", async () => {
    await open({ class: "3" });

    expect(player.render).toHaveBeenCalledWith(
      expect.objectContaining({
        lessonId: "lesson_1",
        mode: "sample",
        exitHref: "/?class=3#lessons",
      }),
    );
  });

  it("puts nothing around the lesson: no parent corner and no link", async () => {
    await open({ class: "3" });

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["1", true],
    ["2", true],
    ["3", false],
    ["5", false],
    [undefined, true],
  ])(
    "reads aloud by itself for class %s: %s (FR-PROF-08)",
    async (gradeClass, isOn) => {
      await open(gradeClass === undefined ? {} : { class: gradeClass });

      expect(screen.getByText(`read-aloud ${isOn}`)).toBeInTheDocument();
    },
  );
});
