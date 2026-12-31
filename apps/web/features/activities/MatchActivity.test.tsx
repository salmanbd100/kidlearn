import {
  type MatchActivity as MatchDefinition,
  validMatch,
} from "@kidlearn/types";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PICTURE_CARD } from "@/shared/components/kid/match-picture";
import { Providers } from "@/shared/components/Providers";
import { usePairing } from "@/shared/hooks/use-pairing";
import { NOT_QUITE_MS } from "@/shared/hooks/use-wiggle";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { evaluatePair } from "./evaluate";
import { MatchActivity } from "./MatchActivity";
import type { ActivityFeedback } from "./use-activity-feedback";

/**
 * Tap rules are driven through `usePairing` directly; jsdom does no layout, so connecting lines are
 * not tested.
 */

const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(),
  isPlaying: false,
  muted: false,
  setMuted: vi.fn(),
}));

vi.mock("@/shared/components/AudioProvider", async () => {
  const actual = await vi.importActual<
    typeof import("@/shared/components/AudioProvider")
  >("@/shared/components/AudioProvider");
  return { ...actual, useAudio: () => audio };
});

function feedbackSpy() {
  const spy = {
    success: vi.fn<(anchor?: { x: number; y: number }) => void>(),
    retry: vi.fn<() => void>(),
  };
  // `satisfies` keeps the mock's own type for `.mock.calls`.
  return spy satisfies ActivityFeedback;
}

function pairingSpies() {
  return {
    isCorrectPair: vi.fn((leftId: string, rightId: string) =>
      evaluatePair(validMatch, leftId, rightId),
    ),
    onCorrect: vi.fn<(leftId: string, rightId: string) => void>(),
    onWrong: vi.fn<(leftId: string, rightId: string) => void>(),
    onAllMatched: vi.fn<() => void>(),
    totalPairs: validMatch.pairs.length,
  };
}

describe("usePairing", () => {
  it("selects the card that was tapped", () => {
    const { result } = renderHook(() => usePairing(pairingSpies()));

    act(() => result.current.tap("left", "sun"));

    expect(result.current.selected).toEqual({ side: "left", id: "sun" });
  });

  it("deselects when the selected card is tapped again", () => {
    const { result } = renderHook(() => usePairing(pairingSpies()));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("left", "sun"));

    expect(result.current.selected).toBeUndefined();
  });

  it("moves the selection when a second card in the same set is tapped", () => {
    const callbacks = pairingSpies();
    const { result } = renderHook(() => usePairing(callbacks));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("left", "moon"));

    expect(result.current.selected).toEqual({ side: "left", id: "moon" });
    expect(callbacks.onWrong).not.toHaveBeenCalled();
  });

  it("locks a correct pair and reports it", () => {
    const callbacks = pairingSpies();
    const { result } = renderHook(() => usePairing(callbacks));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("right", "day"));

    expect([...result.current.matched]).toEqual([["sun", "day"]]);
    expect(result.current.selected).toBeUndefined();
    expect(callbacks.onCorrect).toHaveBeenCalledWith("sun", "day");
    expect(callbacks.onWrong).not.toHaveBeenCalled();
  });

  it("locks the same pair tapped right set first (FR-ACT-03)", () => {
    const callbacks = pairingSpies();
    const { result } = renderHook(() => usePairing(callbacks));

    act(() => result.current.tap("right", "day"));
    act(() => result.current.tap("left", "sun"));

    expect([...result.current.matched]).toEqual([["sun", "day"]]);
    expect(callbacks.onCorrect).toHaveBeenCalledWith("sun", "day");
  });

  it("gives both cards of a pair the same colour, and each pair its own", () => {
    const { result } = renderHook(() => usePairing(pairingSpies()));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("right", "day"));
    act(() => result.current.tap("left", "moon"));
    act(() => result.current.tap("right", "night"));

    expect(result.current.pairIndexOf("sun")).toBe(
      result.current.pairIndexOf("day"),
    );
    expect(result.current.pairIndexOf("moon")).toBe(
      result.current.pairIndexOf("night"),
    );
    expect(result.current.pairIndexOf("sun")).not.toBe(
      result.current.pairIndexOf("moon"),
    );
  });

  it("keeps a matched card's colour when a later pair is matched", () => {
    const { result } = renderHook(() => usePairing(pairingSpies()));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("right", "day"));
    const first = result.current.pairIndexOf("sun");
    act(() => result.current.tap("left", "moon"));
    act(() => result.current.tap("right", "night"));

    expect(result.current.pairIndexOf("sun")).toBe(first);
  });

  it("clears the selection and asks for another go on a wrong pair (FR-ACT-05)", () => {
    const callbacks = pairingSpies();
    const { result } = renderHook(() => usePairing(callbacks));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("right", "night"));

    expect(result.current.matched.size).toBe(0);
    expect(result.current.selected).toBeUndefined();
    expect(callbacks.onWrong).toHaveBeenCalledWith("sun", "night");
    expect(callbacks.onCorrect).not.toHaveBeenCalled();
  });

  it("gives the child unlimited retries — a wrong pair never ends the activity", () => {
    const callbacks = pairingSpies();
    const { result } = renderHook(() => usePairing(callbacks));

    for (let attempt = 0; attempt < 5; attempt += 1) {
      act(() => result.current.tap("left", "sun"));
      act(() => result.current.tap("right", "night"));
    }

    expect(callbacks.onWrong).toHaveBeenCalledTimes(5);
    expect(callbacks.onAllMatched).not.toHaveBeenCalled();
  });

  it("ignores a tap on a card that is already matched", () => {
    const callbacks = pairingSpies();
    const { result } = renderHook(() => usePairing(callbacks));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("right", "day"));
    act(() => result.current.tap("left", "sun"));

    expect(result.current.selected).toBeUndefined();
    expect(callbacks.onWrong).not.toHaveBeenCalled();
  });

  it("reports every pair matched, once, when the last one lands", () => {
    const callbacks = pairingSpies();
    const { result, rerender } = renderHook(() => usePairing(callbacks));

    act(() => result.current.tap("left", "sun"));
    act(() => result.current.tap("right", "day"));
    expect(callbacks.onAllMatched).not.toHaveBeenCalled();

    act(() => result.current.tap("left", "moon"));
    act(() => result.current.tap("right", "night"));
    rerender();
    rerender();

    expect(callbacks.onAllMatched).toHaveBeenCalledTimes(1);
  });
});

describe("MatchActivity", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderActivity(
    locale: "en" | "bn" = "en",
    definition: MatchDefinition = validMatch,
  ) {
    const feedback = feedbackSpy();
    const onActivityComplete = vi.fn();
    render(
      <Providers locale={locale}>
        <MatchActivity
          definition={definition}
          locale={locale}
          feedback={feedback}
          onActivityComplete={onActivityComplete}
        />
      </Providers>,
    );
    return { feedback, onActivityComplete };
  }

  function tapCard(id: string) {
    fireEvent.click(screen.getByTestId(`match-card-${id}`));
  }

  it("puts every card of both sets on the board", () => {
    renderActivity();

    for (const id of ["sun", "moon", "day", "night"]) {
      expect(screen.getByTestId(`match-card-${id}`)).toBeInTheDocument();
    }
  });

  it("labels each card in the child's own language, not the payload's first one", () => {
    renderActivity("bn");

    expect(screen.getByTestId("match-card-sun")).toHaveTextContent("সূর্য");
    expect(screen.getByTestId("match-card-night")).toHaveTextContent("রাত");
  });

  it("marks the tapped card as picked", () => {
    renderActivity();

    tapCard("sun");

    expect(screen.getByTestId("match-card-sun")).toHaveAttribute(
      "data-state",
      "selected",
    );
  });

  it("locks both cards of a correct pair and cheers", () => {
    const { feedback } = renderActivity();

    tapCard("sun");
    tapCard("day");

    expect(screen.getByTestId("match-card-sun")).toHaveAttribute(
      "data-state",
      "matched",
    );
    expect(screen.getByTestId("match-card-day")).toHaveAttribute(
      "data-state",
      "matched",
    );
    expect(feedback.success).toHaveBeenCalledTimes(1);
  });

  it("draws one connecting line per matched pair", () => {
    renderActivity();

    expect(screen.queryAllByTestId("match-line")).toHaveLength(0);

    tapCard("sun");
    tapCard("day");

    expect(screen.getAllByTestId("match-line")).toHaveLength(1);
  });

  it("leaves a wrong pair unlocked and encourages instead (FR-ACT-05)", () => {
    const { feedback } = renderActivity();

    tapCard("sun");
    tapCard("night");

    expect(screen.getByTestId("match-card-sun")).toHaveAttribute(
      "data-state",
      "idle",
    );
    expect(screen.getByTestId("match-card-night")).toHaveAttribute(
      "data-state",
      "idle",
    );
    expect(feedback.retry).toHaveBeenCalledTimes(1);
    expect(feedback.success).not.toHaveBeenCalled();
  });

  it("speaks the card the child tapped, in their own language", () => {
    renderActivity("bn");
    audio.play.mockClear();

    tapCard("sun");

    expect(audio.play).toHaveBeenCalledWith(
      validMatch.leftSet[0].audio?.bn.url,
      expect.objectContaining({ interrupt: true }),
    );
  });

  it("stays silent for a card the payload gives no voice", () => {
    renderActivity();
    audio.play.mockClear();

    tapCard("day");

    expect(audio.play).not.toHaveBeenCalled();
  });

  it("reports completion when the last pair is matched", () => {
    const { onActivityComplete } = renderActivity();

    tapCard("sun");
    tapCard("day");
    expect(onActivityComplete).not.toHaveBeenCalled();

    tapCard("moon");
    tapCard("night");

    expect(onActivityComplete).toHaveBeenCalledTimes(1);
  });

  it("shows no error iconography anywhere on the board (FR-ACT-05)", () => {
    renderActivity();

    tapCard("sun");
    tapCard("night");

    expect(screen.queryByText("✗")).not.toBeInTheDocument();
    expect(screen.getByTestId("activity-match").textContent).not.toMatch(
      /wrong|try again/i,
    );
  });

  it("marks a wrong pair with a have-another-go cue that needs no motion", () => {
    renderActivity();

    tapCard("sun");
    tapCard("night");

    // The shake vanishes under reduced motion; the static mark remains (design.md §2.3).
    for (const id of ["sun", "night"]) {
      expect(
        within(screen.getByTestId(`match-card-${id}`)).getByTestId(
          "status-mark-retry",
        ),
      ).toBeInTheDocument();
    }
  });

  it("marks a matched card done with a shape, not only its pair colour", () => {
    renderActivity();

    tapCard("sun");
    tapCard("day");

    expect(
      within(screen.getByTestId("match-card-sun")).getByTestId(
        "status-mark-done",
      ),
    ).toBeInTheDocument();
  });

  it("clears the shake and the cue once it has run", () => {
    vi.useFakeTimers();
    renderActivity();

    tapCard("sun");
    tapCard("night");
    act(() => {
      vi.advanceTimersByTime(NOT_QUITE_MS);
    });

    const card = screen.getByTestId("match-card-sun");
    expect(card.innerHTML).not.toMatch(/animate-wiggle/);
    expect(within(card).queryByTestId("status-mark-retry")).toBeNull();
  });

  const picture = {
    kind: "image" as const,
    url: "https://res.cloudinary.com/kidlearn/hens.png",
  };
  const withoutPictures: MatchDefinition = {
    ...validMatch,
    leftSet: validMatch.leftSet.map(({ image: _, ...item }) => item),
    rightSet: validMatch.rightSet.map(({ image: _, ...item }) => item),
  };

  it("gives a picture all the room its label leaves, on a card made larger for it", () => {
    renderActivity("en", {
      ...withoutPictures,
      leftSet: withoutPictures.leftSet.map((item) => ({
        ...item,
        image: picture,
      })),
    });

    const drawn = screen.getByTestId("match-card-sun").querySelector("img");
    expect(drawn).toHaveClass("min-h-0", "flex-1", "w-full");
    expect(drawn).not.toHaveClass("size-8");
    // Both sets: a pair reads as a pair when its cards are one size.
    for (const id of ["sun", "day"]) {
      expect(screen.getByTestId(`match-card-${id}`)).toHaveClass(
        ...PICTURE_CARD.split(" "),
      );
    }
  });

  it("leaves cards with no picture their size", () => {
    renderActivity("en", withoutPictures);

    expect(screen.getByTestId("match-card-sun")).not.toHaveClass(
      ...PICTURE_CARD.split(" "),
    );
  });

  it("draws an emoji larger on a board where other cards have pictures", () => {
    const [first, second] = withoutPictures.leftSet;
    const label = { en: "🌙 Moon", bn: "🌙 চাঁদ" };
    const mixed = (image?: typeof picture): MatchDefinition => ({
      ...withoutPictures,
      leftSet: [
        { ...first, ...(image && { image }) },
        { ...second, label },
      ],
    });
    const LARGER = "portrait:max-md:text-5xl";

    renderActivity("en", mixed(picture));
    expect(screen.getByText("🌙")).toHaveClass(LARGER);

    cleanup();
    renderActivity("en", mixed());
    expect(screen.getByText("🌙")).not.toHaveClass(LARGER);
  });
});
