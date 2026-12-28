import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const effects = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock("@/shared/components/SoundEffects", async (importActual) => ({
  ...(await importActual<typeof import("@/shared/components/SoundEffects")>()),
  useSoundEffect: () => effects.play,
}));

const { STAR_STAGGER_MS, StarBurst } = await import("./StarBurst");

describe("StarBurst", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    effects.play.mockClear();
  });

  afterEach(() => vi.useRealTimers());

  it("plays one rising note as each star lands", () => {
    render(<StarBurst count={3} />);

    act(() => vi.advanceTimersByTime(0));
    expect(effects.play.mock.calls).toEqual([["star1"]]);

    act(() => vi.advanceTimersByTime(STAR_STAGGER_MS));
    expect(effects.play.mock.calls).toEqual([["star1"], ["star2"]]);

    act(() => vi.advanceTimersByTime(STAR_STAGGER_MS * 5));
    expect(effects.play.mock.calls).toEqual([["star1"], ["star2"], ["star3"]]);
  });

  it("is silent when no star was earned", () => {
    render(<StarBurst count={0} />);

    act(() => vi.advanceTimersByTime(STAR_STAGGER_MS * 5));

    expect(effects.play).not.toHaveBeenCalled();
  });

  it("drops the notes still to come when the child leaves", () => {
    const { unmount } = render(<StarBurst count={3} />);
    act(() => vi.advanceTimersByTime(0));

    unmount();
    act(() => vi.advanceTimersByTime(STAR_STAGGER_MS * 5));

    expect(effects.play).toHaveBeenCalledTimes(1);
  });
});
