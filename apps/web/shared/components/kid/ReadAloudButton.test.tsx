import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlayOptions } from "@/shared/components/AudioProvider";

const audio = vi.hoisted(() => ({
  play: vi.fn(async (_url: string, _opts?: unknown) => {}),
  stop: vi.fn(),
  playingUrl: undefined as string | undefined,
}));

vi.mock("@/shared/components/AudioProvider", () => ({
  useAudio: () => audio,
  AudioProvider: ({ children }: { children: ReactNode }) => children,
}));

const { ReadAloudButton } = await import("./ReadAloudButton");

const CLIP = "/audio/question.en.mp3";

function lastOptions(): PlayOptions | undefined {
  // Typed from the stub, not the real hook, so the options arrive as `unknown`.
  return audio.play.mock.calls.at(-1)?.[1] as PlayOptions | undefined;
}

describe("ReadAloudButton", () => {
  beforeEach(() => {
    audio.play.mockClear();
    audio.stop.mockClear();
    audio.playingUrl = undefined;
  });

  it("renders nothing when there is no clip for the locale (FR-QUIZ-05)", () => {
    const { container } = render(
      <ReadAloudButton label="Read it to me" isAutoPlay />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(audio.play).not.toHaveBeenCalled();
  });

  it("plays once on arrival when read-aloud is on", () => {
    const { rerender } = render(
      <ReadAloudButton url={CLIP} label="Read it to me" isAutoPlay />,
    );
    rerender(<ReadAloudButton url={CLIP} label="Read it to me" isAutoPlay />);

    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.play).toHaveBeenCalledWith(
      CLIP,
      expect.objectContaining({ interrupt: true }),
    );
  });

  it("waits for a tap when read-aloud is off", () => {
    render(
      <ReadAloudButton url={CLIP} label="Read it to me" isAutoPlay={false} />,
    );
    expect(audio.play).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Read it to me" }));

    expect(audio.play).toHaveBeenCalledWith(
      CLIP,
      expect.objectContaining({ interrupt: true }),
    );
  });

  it("meets the 48px kid touch-target floor", () => {
    render(
      <ReadAloudButton url={CLIP} label="Read it to me" isAutoPlay={false} />,
    );

    expect(screen.getByRole("button", { name: "Read it to me" })).toHaveClass(
      "min-h-12",
      "min-w-12",
    );
  });

  it("shows and reports a stop control while its clip plays, and stops on a second tap", () => {
    const onFinished = vi.fn();
    const { container, rerender } = render(
      <ReadAloudButton
        url={CLIP}
        label="Read it to me"
        isAutoPlay={false}
        onFinished={onFinished}
      />,
    );
    const button = screen.getByRole("button", { name: "Read it to me" });

    fireEvent.click(button);
    audio.playingUrl = CLIP;
    rerender(
      <ReadAloudButton
        url={CLIP}
        label="Read it to me"
        isAutoPlay={false}
        onFinished={onFinished}
      />,
    );
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector('[data-icon="stop"]')).not.toBeNull();

    fireEvent.click(button);
    expect(audio.stop).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector('[data-icon="speaker"]')).not.toBeNull();
    // Stopping is the clip being over for the caller: the intro's "Let's go" must still cue.
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("is not pressed while another clip holds the channel", () => {
    const { rerender } = render(
      <ReadAloudButton url={CLIP} label="Read it to me" isAutoPlay={false} />,
    );
    const button = screen.getByRole("button", { name: "Read it to me" });

    fireEvent.click(button);
    audio.playingUrl = "/audio/feedback/correct-1.mp3";
    rerender(
      <ReadAloudButton url={CLIP} label="Read it to me" isAutoPlay={false} />,
    );

    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(audio.stop).not.toHaveBeenCalled();
    expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it("calls back when the clip is over", () => {
    const onFinished = vi.fn();
    render(
      <ReadAloudButton
        url={CLIP}
        label="Read it to me"
        isAutoPlay
        onFinished={onFinished}
      />,
    );

    act(() => lastOptions()?.onFinished?.("ended"));

    expect(onFinished).toHaveBeenCalledTimes(1);
  });
});
