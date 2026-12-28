import type { WorldLessonResponse } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const audio = vi.hoisted(() => ({ play: vi.fn(async () => {}) }));

vi.mock("@/shared/components/AudioProvider", () => ({
  useAudio: () => audio,
  AudioProvider: ({ children }: { children: ReactNode }) => children,
}));

const { LessonTile } = await import("./LessonTile");

function lesson(
  overrides: Partial<WorldLessonResponse> = {},
): WorldLessonResponse {
  return {
    id: "lesson_1",
    slug: "letter-a-sounds",
    title: "The Letter A",
    worldId: "world_jungle",
    sortOrder: 1,
    thumbnailUrl: null,
    durationEstimateSec: null,
    nameAudioUrl: null,
    progress: null,
    completed: false,
    ...overrides,
  };
}

function renderTile(item: WorldLessonResponse) {
  const onOpen = vi.fn();
  render(
    <Providers locale="en">
      <LessonTile lesson={item} onOpen={onOpen} />
    </Providers>,
  );
  return { onOpen };
}

describe("LessonTile", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
  });

  it("speaks the lesson's name and opens it on the same tap", () => {
    const { onOpen } = renderTile(
      lesson({ nameAudioUrl: "https://cdn.kidlearn.test/audio/letter-a.mp3" }),
    );

    fireEvent.click(screen.getByRole("button", { name: /The Letter A/ }));

    // Both, on one tap: the channel outlives this tree, so the name carries into
    // the lesson that is already loading rather than being cut off by it.
    expect(audio.play).toHaveBeenCalledWith(
      "https://cdn.kidlearn.test/audio/letter-a.mp3",
    );
    expect(onOpen).toHaveBeenCalledWith("lesson_1");
  });

  it("still opens the lesson when no voice-over exists yet", () => {
    // `nameAudioUrl` is a reserved `null` until the voice pipeline fills it; silence must never mean a dead tile.
    const { onOpen } = renderTile(lesson());

    fireEvent.click(screen.getByRole("button", { name: /The Letter A/ }));

    expect(audio.play).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledWith("lesson_1");
  });

  it("always shows the title, so meaning never rests on the picture", () => {
    renderTile(lesson());

    expect(screen.getByText("The Letter A")).toBeInTheDocument();
  });

  it("marks a finished lesson with a star, says so, and still opens it", () => {
    const { onOpen } = renderTile(lesson({ completed: true }));

    expect(screen.getByTestId("lesson-finished")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Play The Letter A again — you finished this one",
      }),
    );
    expect(onOpen).toHaveBeenCalledWith("lesson_1");
  });

  it("leaves an unfinished lesson unmarked", () => {
    renderTile(lesson());

    expect(screen.queryByTestId("lesson-finished")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Play The Letter A" }),
    ).toBeInTheDocument();
  });
});
