"use client";

import { Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudio } from "@/shared/components/AudioProvider";
import { IconControl } from "./IconControl";

export interface ReadAloudButtonProps {
  /** The clip for the child's locale; `null` hides the control (FR-QUIZ-05). */
  url: string | null;
  /** Accessible name. Kept constant while playing: `aria-pressed` carries the state. */
  label: string;
  /** Play once on mount — pass the child's read-aloud preference (FR-PROF-08). */
  autoPlay: boolean;
  /** Called when the clip is over or could not play, so a caller can cue the next step. */
  onFinished?: () => void;
}

/**
 * The speaker beside every text a child reads (design.md §7). Remount it with a `key` to speak a
 * new text on arrival: two questions may share a clip and must each be read.
 */
export function ReadAloudButton({
  url,
  label,
  autoPlay,
  onFinished,
}: ReadAloudButtonProps) {
  const { play, stop, isPlaying } = useAudio();
  const [isPlayingHere, setIsPlayingHere] = useState(false);

  const speak = useCallback(() => {
    if (url === null) return;
    setIsPlayingHere(true);
    void play(url, {
      interrupt: true,
      onFinished: () => {
        setIsPlayingHere(false);
        onFinished?.();
      },
    });
  }, [play, url, onFinished]);

  // Read through refs so only arrival speaks: a re-render with a new `onFinished` must not restart the clip.
  const arrival = useRef({ autoPlay, speak });
  useEffect(() => {
    if (arrival.current.autoPlay) arrival.current.speak();
  }, []);

  // `stop()` or mute ended the channel without calling back. On the falling edge only: the clip
  // started on arrival is not playing yet when this first runs.
  const wasPlaying = useRef(isPlaying);
  useEffect(() => {
    if (wasPlaying.current && !isPlaying) setIsPlayingHere(false);
    wasPlaying.current = isPlaying;
  }, [isPlaying]);

  if (url === null) return null;

  const isPressed = isPlayingHere && isPlaying;

  return (
    <IconControl
      label={label}
      isPressed={isPressed}
      onPress={() => {
        if (isPressed) {
          stop();
          setIsPlayingHere(false);
        } else {
          speak();
        }
      }}
    >
      <Volume2 aria-hidden="true" className="size-8" />
    </IconControl>
  );
}
