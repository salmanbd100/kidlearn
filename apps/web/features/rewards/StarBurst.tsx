"use client";

import { useIsMotionReduced } from "@kidlearn/ui";
import { Star } from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import { useSoundEffect } from "@/shared/components/SoundEffects";

/** Long enough that each star is its own event, per `design.md §5.1`. */
export const STAR_STAGGER_MS = 400;

const STAR_NOTES = ["star1", "star2", "star3"] as const;

export function StarBurst({ count }: { count: number }) {
  const isMotionReduced = useIsMotionReduced();
  const playEffect = useSoundEffect();

  // One rising note as each star lands.
  useEffect(() => {
    const timers = Array.from({ length: count }, (_, index) =>
      window.setTimeout(
        () => playEffect(STAR_NOTES[index % STAR_NOTES.length]),
        index * STAR_STAGGER_MS,
      ),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [count, playEffect]);

  return (
    <ol
      aria-hidden="true"
      data-testid="star-burst"
      className="flex flex-wrap items-center justify-center gap-4"
    >
      {Array.from({ length: count }, (_, index) => (
        <motion.li
          // The stars are identical and ordered; there is nothing else to key on.
          // biome-ignore lint/suspicious/noArrayIndexKey: a star has no identity
          key={index}
          data-testid="star-burst-star"
          className="flex"
          // Reduced motion gets the finished screen rather than a slower
          // version: Motion writes transforms as inline styles that no
          // stylesheet can neutralise (design.md §5.2).
          initial={isMotionReduced ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          // A duration-bound spring rather than stiffness and damping: those
          // settle in about a second, and each star's pop is capped at
          // `--dur-slow` (design.md §5.2). The stagger between them is not.
          transition={{
            type: "spring",
            duration: 0.4,
            bounce: 0.45,
            delay: isMotionReduced ? 0 : (index * STAR_STAGGER_MS) / 1000,
          }}
        >
          <Star className="size-20 fill-accent text-accent sm:size-24 short:size-14" />
        </motion.li>
      ))}
    </ol>
  );
}
