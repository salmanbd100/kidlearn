import {
  invalidActivityUnknownType,
  invalidDragDropUnmappedItem,
  validDragDrop,
  validDragDropTextOnly,
  validMatch,
  validPuzzle,
  validTrace,
} from "@kidlearn/types";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { ActivityEngine, CELEBRATION_MS } from "./ActivityEngine";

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

const effects = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock("@/shared/components/SoundEffects", async (importActual) => ({
  ...(await importActual<typeof import("@/shared/components/SoundEffects")>()),
  useSoundEffect: () => effects.play,
}));

// jsdom has no canvas 2d context, so the real library throws on first burst.
const readAloud = vi.hoisted(() => ({ isOn: true }));
vi.mock("@/features/children/active-child", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/children/active-child")
  >("@/features/children/active-child");
  return { ...actual, useReadAloud: () => readAloud.isOn };
});

vi.mock("canvas-confetti", () => ({
  default: Object.assign(vi.fn(), { create: () => vi.fn() }),
}));

function renderEngine(definition: unknown, locale: "en" | "bn" = "en") {
  const onComplete = vi.fn();
  render(
    <Providers locale={locale}>
      <ActivityEngine
        definition={definition}
        locale={locale}
        onComplete={onComplete}
      />
    </Providers>,
  );
  return onComplete;
}

describe("ActivityEngine", () => {
  beforeEach(() => {
    readAloud.isOn = true;
    resetI18nForTests();
    audio.play.mockClear();
    effects.play.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("parse and dispatch (FR-ACT-06)", () => {
    it("renders the drag-drop renderer for a drag-drop payload", () => {
      renderEngine(validDragDrop);

      expect(screen.getByTestId("activity-drag-drop")).toBeInTheDocument();
    });

    it("renders the trace renderer for a trace payload", () => {
      renderEngine(validTrace);

      expect(screen.getByTestId("activity-trace")).toBeInTheDocument();
    });

    it("renders the match renderer for a match payload", () => {
      renderEngine(validMatch);

      expect(screen.getByTestId("activity-match")).toBeInTheDocument();
    });

    it("renders the puzzle renderer for a puzzle payload", () => {
      renderEngine(validPuzzle);

      expect(screen.getByTestId("activity-puzzle")).toBeInTheDocument();
    });

    it("plays a payload carrying a field this bundle does not know", () => {
      // An old bundle served newer content: the unknown field is dropped, not the step.
      renderEngine({ ...validDragDrop, hint: "from a newer deploy" });

      expect(screen.getByTestId("activity-drag-drop")).toBeInTheDocument();
      expect(screen.queryByTestId("activity-oops")).not.toBeInTheDocument();
    });

    it("shows the oops screen instead of crashing on an unknown type", () => {
      renderEngine(invalidActivityUnknownType);

      expect(screen.getByTestId("activity-oops")).toBeInTheDocument();
      expect(
        screen.queryByTestId("activity-drag-drop"),
      ).not.toBeInTheDocument();
    });

    it("shows the oops screen for a payload of the right type but broken content", () => {
      renderEngine(invalidDragDropUnmappedItem);

      expect(screen.getByTestId("activity-oops")).toBeInTheDocument();
    });

    it("never traps the child behind a broken payload — skip completes the step", () => {
      const onComplete = renderEngine(invalidActivityUnknownType);

      fireEvent.click(screen.getByRole("button", { name: /Let's go on!/ }));

      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("logs the validation failure for whoever authored the payload", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});

      renderEngine(invalidActivityUnknownType);

      expect(error).toHaveBeenCalled();
      error.mockRestore();
    });

    it("speaks a friendly prompt on the oops screen rather than sitting silent", () => {
      renderEngine(invalidActivityUnknownType);

      expect(audio.play).toHaveBeenCalledWith(
        "/audio/feedback/oops-en.mp3",
        expect.objectContaining({ interrupt: true }),
      );
    });
  });

  describe("instruction audio (NFR-A11Y-01)", () => {
    it("stays quiet on mount with read-aloud off", () => {
      readAloud.isOn = false;
      renderEngine(validDragDrop);

      expect(audio.play).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Read it to me" }),
      ).toBeInTheDocument();
    });

    it("shows the written instruction and hides the speaker when there is no audio", () => {
      renderEngine(validDragDropTextOnly);

      expect(screen.getByTestId("activity-instruction")).toHaveTextContent(
        "Put each word with its kind.",
      );
      expect(
        screen.queryByRole("button", { name: "Read it to me" }),
      ).toBeNull();
      expect(audio.play).not.toHaveBeenCalled();
    });

    it("plays the instruction on mount without waiting for a tap", () => {
      renderEngine(validDragDrop);

      expect(audio.play).toHaveBeenCalledWith(
        validDragDrop.instructionAudio?.en.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("plays the child's own locale, not English", () => {
      renderEngine(validDragDrop, "bn");

      expect(audio.play).toHaveBeenCalledWith(
        validDragDrop.instructionAudio?.bn.url,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("replays the instruction from a control the child can hit", () => {
      renderEngine(validDragDrop);
      audio.play.mockClear();

      fireEvent.click(screen.getByRole("button", { name: "Read it to me" }));

      expect(audio.play).toHaveBeenCalledWith(
        validDragDrop.instructionAudio?.en.url,
        expect.objectContaining({ interrupt: true }),
      );
    });
  });

  describe("completion (FR-ACT-05)", () => {
    function matchEveryPair() {
      for (const id of ["sun", "day", "moon", "night"]) {
        fireEvent.click(screen.getByTestId(`match-card-${id}`));
      }
    }

    it("celebrates before handing the step back, and completes exactly once", () => {
      vi.useFakeTimers();
      const onComplete = renderEngine(validMatch);

      matchEveryPair();

      expect(screen.getByTestId("activity-celebration")).toBeInTheDocument();
      expect(onComplete).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(CELEBRATION_MS);
      });

      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it("plays the win a beat after the last answer's own cheer", () => {
      vi.useFakeTimers();
      renderEngine(validMatch);

      matchEveryPair();
      expect(effects.play).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(CELEBRATION_MS - 1);
      });
      expect(effects.play.mock.calls).toEqual([["win"]]);
    });

    it("lets an impatient child tap through the celebration", () => {
      vi.useFakeTimers();
      const onComplete = renderEngine(validMatch);

      matchEveryPair();
      fireEvent.click(screen.getByTestId("activity-celebration"));

      expect(onComplete).toHaveBeenCalledTimes(1);

      // The timer that was already running must not complete the step twice.
      act(() => {
        vi.advanceTimersByTime(CELEBRATION_MS * 2);
      });

      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });
});
