"use client";

import { Square, Volume2 } from "lucide-react";
import {
  type ReactElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAudio } from "@/shared/components/AudioProvider";
import { IconControl } from "@/shared/components/kid/IconControl";

export interface ReadAloudButtonProps {
  /** The clip for the child's locale; absent hides the control (FR-QUIZ-05). */
  url?: string;
  /** Accessible name. Kept constant while playing: `aria-pressed` carries the state. */
  label: string;
  /** Play once on mount — pass the child's read-aloud preference (FR-PROF-08). */
  isAutoPlay: boolean;
  /** Called when the clip is over, could not play, or the child stopped it, so a caller can cue the next step. */
  onFinished?: () => void;
}

/**
 * The speaker beside every text a child reads (design.md §7). Remount it with a `key` to speak a
 * new text on arrival: two questions may share a clip and must each be read.
 */
export function ReadAloudButton({
  url,
  label,
  isAutoPlay,
  onFinished,
}: ReadAloudButtonProps): ReactElement | null {
  const { play, stop, playingUrl } = useAudio();
  const [isPlayingHere, setIsPlayingHere] = useState(false);

  const speak = useCallback(() => {
    if (url === undefined) return;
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
  const arrival = useRef({ isAutoPlay, speak });
  useEffect(() => {
    if (arrival.current.isAutoPlay) arrival.current.speak();
  }, []);

  // `stop()`, mute or another clip ended this one without calling back. On the falling edge only:
  // the clip started on arrival is not heard yet when this first runs.
  const wasHeard = useRef(false);
  useEffect(() => {
    const isHeard = url !== undefined && playingUrl === url;
    if (wasHeard.current && !isHeard) setIsPlayingHere(false);
    wasHeard.current = isHeard;
  }, [playingUrl, url]);

  if (url === undefined) return null;

  const isPressed = isPlayingHere && playingUrl === url;

  return (
    <IconControl
      label={label}
      isPressed={isPressed}
      hasOwnSound
      onPress={() => {
        if (isPressed) {
          stop();
          setIsPlayingHere(false);
          // `stop()` never calls back; the child choosing silence is still the clip being over.
          onFinished?.();
        } else {
          speak();
        }
      }}
    >
      {/* The icon carries the state too, not only `aria-pressed`: a second tap stops rather than replays. */}
      {isPressed ? (
        <Square aria-hidden="true" data-icon="stop" className="size-7" />
      ) : (
        <Volume2 aria-hidden="true" data-icon="speaker" className="size-8" />
      )}
    </IconControl>
  );
}
