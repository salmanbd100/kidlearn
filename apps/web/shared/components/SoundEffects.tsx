"use client";

import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { useAudio } from "./AudioProvider";

const SOUND_EFFECTS = {
  tap: "/audio/sfx/tap.mp3",
  page: "/audio/sfx/page.mp3",
  star1: "/audio/sfx/star-1.mp3",
  star2: "/audio/sfx/star-2.mp3",
  star3: "/audio/sfx/star-3.mp3",
  win: "/audio/sfx/win.mp3",
  celebrate: "/audio/sfx/celebrate.mp3",
  unlock: "/audio/feedback/unlock-1.mp3",
} as const;

export type SoundEffect = keyof typeof SOUND_EFFECTS;

type PlayEffect = (effect: SoundEffect) => void;

// Silent without a provider: an effect is decoration, so a component stays usable where there is none.
const SoundEffectsContext = createContext<PlayEffect>(() => {});

/**
 * Short wordless effects, apart from `AudioProvider`'s single voice so that a tap never cuts off the
 * narration. Shares its mute.
 */
export function SoundEffectsProvider({ children }: { children: ReactNode }) {
  const { muted } = useAudio();
  const mutedRef = useRef(muted);
  const elements = useRef(new Map<SoundEffect, HTMLAudioElement>());

  useEffect(() => {
    mutedRef.current = muted;
    if (!muted) return;
    for (const element of elements.current.values()) element.pause();
  }, [muted]);

  const playEffect = useCallback<PlayEffect>((effect) => {
    if (mutedRef.current) return;
    // One element per effect: a repeat restarts it, and a fast tapper does not pile up players.
    const element =
      elements.current.get(effect) ?? new Audio(SOUND_EFFECTS[effect]);
    elements.current.set(effect, element);
    element.currentTime = 0;
    // Refused before the first gesture, or the file failed to load: nothing a child needs to know.
    element.play()?.catch(() => {});
  }, []);

  return (
    <SoundEffectsContext.Provider value={playEffect}>
      {children}
    </SoundEffectsContext.Provider>
  );
}

export function useSoundEffect(): PlayEffect {
  return useContext(SoundEffectsContext);
}

/**
 * A soft pop on every button inside, so no kid component has to ask for one. A control that makes its
 * own sound opts out with `data-tap-sound="off"`.
 */
export function TapSounds({ children }: { children: ReactNode }) {
  const playEffect = useSoundEffect();

  // Capture, because dnd-kit and Radix may stop the click on its way up.
  const handleClickCapture = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (button === null || button.dataset.tapSound === "off") return;
    if (button.getAttribute("aria-disabled") === "true") return;
    playEffect("tap");
  };

  return (
    <div className="contents" onClickCapture={handleClickCapture}>
      {children}
    </div>
  );
}
