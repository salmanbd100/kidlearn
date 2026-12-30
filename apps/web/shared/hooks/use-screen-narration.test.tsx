import { existsSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const audio = vi.hoisted(() => ({
  play: vi.fn(async (_url: string, _options?: { interrupt?: boolean }) => {}),
}));

vi.mock("@/shared/components/AudioProvider", () => ({
  useAudio: () => audio,
  AudioProvider: ({ children }: { children: ReactNode }) => children,
}));

const { SCREEN_NARRATION_KEYS, screenNarrationUrl, useScreenNarration } =
  await import("./use-screen-narration");

function Screen({ isAutoPlay = true }: { isAutoPlay?: boolean }) {
  useScreenNarration("home", isAutoPlay);
  return <p>home</p>;
}

describe("useScreenNarration", () => {
  beforeEach(() => {
    resetI18nForTests();
    audio.play.mockClear();
  });

  // `interrupt: true` on every call is the single-channel guarantee when a child taps faster than a clip plays.
  it("speaks the screen's prompt once on arrival", () => {
    render(
      <Providers locale="en">
        <Screen />
      </Providers>,
    );

    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(audio.play).toHaveBeenCalledWith("/audio/ui/home.en.mp3", {
      interrupt: true,
    });
  });

  it("stays quiet when the child's read-aloud setting is off (FR-PROF-08)", () => {
    render(
      <Providers locale="en">
        <Screen isAutoPlay={false} />
      </Providers>,
    );

    expect(audio.play).not.toHaveBeenCalled();
  });

  it("speaks it in the child's language", () => {
    render(
      <Providers locale="bn">
        <Screen />
      </Providers>,
    );

    expect(audio.play).toHaveBeenCalledWith("/audio/ui/home.bn.mp3", {
      interrupt: true,
    });
  });

  it("resolves assets by screen key and locale", () => {
    expect(screenNarrationUrl("selectProfile", "bn")).toBe(
      "/audio/ui/selectProfile.bn.mp3",
    );
  });
});

describe("the clips in public/audio/ui", () => {
  it.each(
    SCREEN_NARRATION_KEYS.flatMap((key) =>
      (["en", "bn"] as const).map((locale) => screenNarrationUrl(key, locale)),
    ),
  )("has a file at %s, so no screen asks for a 404", (url) => {
    expect(existsSync(join(process.cwd(), "public", url))).toBe(true);
  });
});
