import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { useAudio } from "./AudioProvider";
import { SoundToggle } from "./kid/SoundToggle";
import { Providers } from "./Providers";
import { TapSounds, useSoundEffect } from "./SoundEffects";

class MockAudio {
  static instances: MockAudio[] = [];
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  currentTime = 0;
  addEventListener = vi.fn();
  constructor(public readonly src: string) {
    MockAudio.instances.push(this);
  }
}

function plays(src: string): number {
  return MockAudio.instances
    .filter((element) => element.src === src)
    .reduce((total, element) => total + element.play.mock.calls.length, 0);
}

const TAP = "/audio/sfx/tap.mp3";
const NARRATION = "/audio/story.mp3";

function Controls() {
  const { play } = useAudio();
  const playEffect = useSoundEffect();
  return (
    <>
      <button type="button">plain</button>
      <button type="button" data-tap-sound="off">
        speaker
      </button>
      <button type="button" aria-disabled="true">
        matched
      </button>
      <p>words</p>
      <button
        type="button"
        data-tap-sound="off"
        onClick={() => void play(NARRATION)}
      >
        narrate
      </button>
      <button
        type="button"
        data-tap-sound="off"
        onClick={() => playEffect("win")}
      >
        win
      </button>
    </>
  );
}

function Lonely() {
  const playEffect = useSoundEffect();
  return (
    <button type="button" onClick={() => playEffect("win")}>
      win
    </button>
  );
}
function renderControls() {
  return render(
    <Providers locale="en">
      <TapSounds>
        <Controls />
        <SoundToggle />
      </TapSounds>
    </Providers>,
  );
}

describe("sound effects", () => {
  beforeEach(() => {
    resetI18nForTests();
    window.localStorage.clear();
    MockAudio.instances = [];
    vi.stubGlobal("Audio", MockAudio);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("pops when a button is tapped, and reuses one player", () => {
    renderControls();

    fireEvent.click(screen.getByText("plain"));
    fireEvent.click(screen.getByText("plain"));

    expect(plays(TAP)).toBe(2);
    expect(MockAudio.instances).toHaveLength(1);
  });

  it.each(["speaker", "matched", "words"])("stays quiet for %s", (text) => {
    renderControls();

    fireEvent.click(screen.getByText(text));

    expect(plays(TAP)).toBe(0);
  });

  it("does not cut off the narration", () => {
    renderControls();
    fireEvent.click(screen.getByText("narrate"));

    fireEvent.click(screen.getByText("win"));

    expect(plays("/audio/sfx/win.mp3")).toBe(1);
    const narration = MockAudio.instances.find(
      (element) => element.src === NARRATION,
    );
    expect(narration?.pause).not.toHaveBeenCalled();
  });

  it("is silenced by the sound button, and comes back with it", () => {
    renderControls();
    fireEvent.click(screen.getByRole("button", { name: "Turn sounds off" }));
    const before = plays(TAP);

    fireEvent.click(screen.getByText("plain"));
    fireEvent.click(screen.getByText("win"));
    expect(plays(TAP)).toBe(before);
    expect(plays("/audio/sfx/win.mp3")).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Turn sounds on" }));
    fireEvent.click(screen.getByText("plain"));
    expect(plays(TAP)).toBe(before + 1);
  });

  it("is silent, not broken, without a provider", () => {
    render(<Lonely />);

    fireEvent.click(screen.getByText("win"));

    expect(MockAudio.instances).toHaveLength(0);
  });
});
