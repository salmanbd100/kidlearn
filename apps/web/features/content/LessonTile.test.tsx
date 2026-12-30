import type { SubjectLessonResponse } from "@kidlearn/types";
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
  overrides: Partial<SubjectLessonResponse> = {},
): SubjectLessonResponse {
  return {
    id: "lesson_1",
    slug: "letter-a-sounds",
    title: "The Letter A",
    sortOrder: 1,
    thumbnailUrl: null,
    durationEstimateSec: null,
    nameAudioUrl: null,
    progress: null,
    completed: false,
    thumbnail: null,
    thumbnailEmoji: null,
    ...overrides,
  };
}

function renderTile(
  item: SubjectLessonResponse,
  props: { isNext?: boolean; mascotUrl?: string } = {},
) {
  const onOpen = vi.fn();
  render(
    <Providers locale="en">
      <LessonTile lesson={item} onOpen={onOpen} {...props} />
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

  it("marks a finished lesson with a tick and a word, says so, and still opens it", () => {
    const { onOpen } = renderTile(lesson({ completed: true }));

    expect(screen.getByTestId("finished-badge")).toBeInTheDocument();
    expect(screen.getByText("Done!")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Play The Letter A again — you finished this one",
      }),
    );
    expect(onOpen).toHaveBeenCalledWith("lesson_1");
  });

  it("leaves an unfinished lesson unmarked", () => {
    renderTile(lesson());

    expect(screen.queryByTestId("finished-badge")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Play The Letter A" }),
    ).toBeInTheDocument();
  });

  it("points at the next lesson in words, not only by its look", () => {
    renderTile(lesson(), { isNext: true });

    expect(
      screen.getByRole("button", {
        name: "Play The Letter A — this one is next",
      }),
    ).toHaveTextContent("Play");
  });

  it("draws the lesson's own diagram, and draws it again when a mouse arrives", () => {
    renderTile(
      lesson({
        thumbnail: {
          kind: "diagram",
          diagram: { kind: "ten-frame", frames: 1, filled: 5 },
        },
      }),
    );
    const tile = screen.getByRole("button");
    const drawing = tile.querySelector("svg");
    expect(tile.querySelectorAll("[data-filled]")).toHaveLength(5);

    fireEvent.pointerEnter(tile, { pointerType: "mouse" });

    expect(tile.querySelectorAll("[data-filled]")).toHaveLength(5);
    expect(tile.querySelector("svg")).not.toBe(drawing);
  });

  it("draws the lesson's emoji when it has no drawn picture", () => {
    renderTile(lesson({ thumbnailEmoji: "🐄" }), {
      mascotUrl: "/dev/dolphin.svg",
    });

    const tile = screen.getByRole("button", { name: "Play The Letter A" });
    expect(tile).toHaveTextContent("🐄");
    expect(tile.querySelector("img")).toBeNull();
  });

  it("falls back to the subject's character, even against an API that sends no thumbnail", () => {
    renderTile(lesson({ thumbnail: undefined }), {
      mascotUrl: "/dev/dolphin.svg",
    });

    const picture = screen.getByRole("button").querySelector("img");
    expect(picture?.getAttribute("src")).toContain("dolphin.svg");
    expect(picture).toHaveAttribute("alt", "");
  });
});
