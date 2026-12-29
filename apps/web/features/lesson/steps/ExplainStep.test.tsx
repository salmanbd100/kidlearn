import {
  type LessonDetailResponse,
  validExplainer,
  validExplainerWithoutMedia,
} from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { TapSounds } from "@/shared/components/SoundEffects";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { ExplainStep } from "./ExplainStep";

/** jsdom has no playback, so the channel is a recorder. */
const audio = vi.hoisted(() => ({
  play: vi.fn(async () => {}),
  stop: vi.fn(),
  isPlaying: false,
  playingUrl: undefined as string | undefined,
  muted: false,
  setMuted: vi.fn(),
}));

vi.mock("@/shared/components/AudioProvider", async () => {
  const actual = await vi.importActual<
    typeof import("@/shared/components/AudioProvider")
  >("@/shared/components/AudioProvider");
  return { ...actual, useAudio: () => audio };
});

const readAloud = vi.hoisted(() => ({ isOn: true }));
vi.mock("@/features/children/active-child", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/children/active-child")
  >("@/features/children/active-child");
  return { ...actual, useReadAloud: () => readAloud.isOn };
});

const NARRATION_URL = "https://cdn.kidlearn.test/audio/en/count-on.mp3";

function lessonDetail(
  overrides: Partial<LessonDetailResponse> = {},
): LessonDetailResponse {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    slug: "count-on",
    title: "Counting on",
    subject: {
      id: "subject_maths",
      slug: "mathematics",
      name: "Mathematics",
      sortOrder: 2,
      icon: "numbers",
      palette: { primary: "#1565C0" },
      mascot: null,
    },
    locale: "en",
    introScript: "Hello!",
    introAudioUrl: null,
    assetFallbacks: { introAudioUrl: false },
    explainer: validExplainer,
    activity: null,
    quiz: null,
    progress: null,
    ...overrides,
  };
}

function renderStep(
  overrides: Partial<LessonDetailResponse> = {},
  locale: "en" | "bn" = "en",
) {
  const onComplete = vi.fn();
  render(
    <Providers locale={locale}>
      <TapSounds>
        <ExplainStep
          lesson={lessonDetail(overrides)}
          onComplete={onComplete}
          locale={locale}
        />
      </TapSounds>
    </Providers>,
  );
  return onComplete;
}

/** The clips heard, in order: effects make their own players, apart from the recorded channel. */
const heard: string[] = [];
class MockAudio {
  currentTime = 0;
  pause = vi.fn();
  constructor(private readonly src: string) {}
  play() {
    heard.push(this.src);
    return Promise.resolve();
  }
}

const next = () => screen.getByRole("button", { name: /^Next/ });

describe("ExplainStep", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
    audio.stop.mockClear();
    audio.playingUrl = undefined;
    readAloud.isOn = true;
    heard.length = 0;
    vi.stubGlobal("Audio", MockAudio);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("turns a card with one sound, not a tap on top of a page turn", () => {
    renderStep();

    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(heard).toEqual(["/audio/sfx/page.mp3", "/audio/sfx/page.mp3"]);
  });

  it("answers the last card's button with a tap, as it turns no page", () => {
    renderStep();
    fireEvent.click(next());
    fireEvent.click(next());
    heard.length = 0;

    fireEvent.click(screen.getByRole("button", { name: /Let's play!/ }));

    expect(heard).toEqual(["/audio/sfx/tap.mp3"]);
  });

  it("shows the first card and says where the child is", () => {
    renderStep();

    expect(
      screen.getByRole("heading", { name: "Counting on" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Card 1 of 3");
  });

  it("completes only from the last card", () => {
    const onComplete = renderStep();

    fireEvent.click(next());
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(next());
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Card 3 of 3");

    fireEvent.click(screen.getByRole("button", { name: /Let's play!/ }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("goes back a card, and offers no way back from the first", () => {
    renderStep();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();

    fireEvent.click(next());
    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByRole("status")).toHaveTextContent("Card 1 of 3");
  });

  it("moves between cards on a swipe, but never completes on one", () => {
    const onComplete = renderStep();
    const surface = screen
      .getByRole("heading", {
        name: "Counting on",
      })
      .closest("article")?.parentElement?.parentElement;
    if (!surface) throw new Error("no swipe surface");

    for (let card = 0; card < 4; card += 1) {
      fireEvent.pointerDown(surface, { clientX: 300 });
      fireEvent.pointerUp(surface, { clientX: 100 });
    }

    expect(screen.getByRole("status")).toHaveTextContent("Card 3 of 3");
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("completes at once when the lesson has no explainer", () => {
    const onComplete = renderStep({ explainer: null });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  describe("read-aloud", () => {
    it("reads a narrated card on arrival when read-aloud is on", () => {
      renderStep();

      expect(audio.play).toHaveBeenCalledWith(
        NARRATION_URL,
        expect.objectContaining({ interrupt: true }),
      );
    });

    it("stays quiet on arrival when read-aloud is off, but reads on a tap", () => {
      readAloud.isOn = false;
      renderStep();
      expect(audio.play).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Read it to me" }));

      expect(audio.play).toHaveBeenCalledWith(NARRATION_URL, expect.anything());
    });

    it("shows no speaker on a card with no narration in the child's language", () => {
      renderStep({}, "bn");

      // The fixture narrates only in English; Bangla falls back to nothing, not to English.
      expect(
        screen.queryByRole("button", { name: /পড়ে শোনাও|Read it to me/ }),
      ).toBeNull();
      expect(audio.play).not.toHaveBeenCalled();
    });

    it("stops a card's narration when the child moves to another card", () => {
      renderStep();
      expect(audio.stop).not.toHaveBeenCalled();

      fireEvent.click(next());
      expect(audio.stop).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(audio.stop).toHaveBeenCalledTimes(2);
    });

    it("stops the last card's narration when the step ends", () => {
      const { unmount } = render(
        <Providers locale="en">
          <ExplainStep
            lesson={lessonDetail()}
            onComplete={vi.fn()}
            locale="en"
          />
        </Providers>,
      );

      unmount();

      expect(audio.stop).toHaveBeenCalledTimes(1);
    });

    it("lights the word being read while the card's clip plays", () => {
      audio.playingUrl = NARRATION_URL;
      renderStep();

      const lit = document.querySelector("[data-active='true']");
      expect(lit?.textContent).toBe("Start");
    });
  });

  it("shows the key term under the body", () => {
    renderStep();

    expect(screen.getByTestId("key-term")).toHaveTextContent("count on");
  });

  it("renders a diagram card with its accessible name", () => {
    renderStep({ explainer: validExplainerWithoutMedia });

    expect(
      screen.getByRole("img", {
        name: "Number line from 0 to 10, a hop from 7 to 10, marked 10",
      }),
    ).toBeInTheDocument();
  });
});
