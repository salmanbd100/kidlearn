"use client";

import { toLocale } from "@kidlearn/i18n";
import { cn } from "@kidlearn/ui";
import { motion, type Variants } from "motion/react";
import type { ReactNode } from "react";
import { formatNumber } from "@/shared/lib/format-number";
import { useIsMotionReducedAfterHydration } from "../use-is-motion-reduced-after-hydration";
import { useSiteTranslation } from "../use-site-translation";

const SPRING = { type: "spring", stiffness: 400, damping: 15 } as const;

/** Each picture plays once, when most of it is on screen, so a visitor sees it rather than misses it. */
const IN_VIEW = { once: true, amount: 0.6 } as const;

/** Under reduced motion the picture renders settled, in its final state, and never moves. */
function playOnce(isMotionReduced: boolean) {
  return {
    initial: isMotionReduced ? false : "from",
    animate: isMotionReduced ? "to" : undefined,
    whileInView: "to",
    viewport: IN_VIEW,
  } as const;
}

// Brand hues are allowed in the pictures: decorative art, not UI (design.md §2.2).
const STEPS = [
  { key: "hello", tint: "bg-coral/25", Picture: HelloPicture },
  { key: "learn", tint: "bg-mint/30", Picture: LearnPicture },
  { key: "play", tint: "bg-grape/20", Picture: PlayPicture },
  { key: "quiz", tint: "bg-sky/25", Picture: QuizPicture },
  { key: "stars", tint: "bg-sunshine/40", Picture: StarsPicture },
] as const;

/** The five steps every lesson has, in order. */
export function LessonSteps() {
  const { t, i18n } = useSiteTranslation();
  const isMotionReduced = useIsMotionReducedAfterHydration();
  const locale = toLocale(i18n.resolvedLanguage);

  return (
    // Keyed so the flip to reduced motion remounts every picture settled rather than animating it.
    <ol
      key={isMotionReduced ? "still" : "moving"}
      className="grid gap-5 md:grid-cols-5 md:gap-4 lg:gap-6"
    >
      {STEPS.map(({ key, tint, Picture }, index) => (
        // Picture beside the words on a phone: five full-width tiles were two screens of scrolling.
        <li
          key={key}
          className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 md:flex md:flex-col md:items-stretch"
        >
          <div
            className={cn(
              "flex aspect-4/3 items-center justify-center rounded-lg p-3",
              tint,
            )}
          >
            <Picture isMotionReduced={isMotionReduced} />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="font-display text-2xl font-semibold leading-tight">
              {formatNumber(index + 1, locale)}. {t(`home.steps.${key}.title`)}
            </h3>
            <p className="text-lg leading-snug text-muted-foreground">
              {t(`home.steps.${key}.detail`)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Picture({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 160 120"
      className="h-full max-h-40 w-full"
    >
      {children}
    </svg>
  );
}

const POP: Variants = {
  from: { scale: 0.6, opacity: 0 },
  to: { scale: 1, opacity: 1 },
};

/** A face with something to say. */
function HelloPicture({ isMotionReduced }: { isMotionReduced: boolean }) {
  return (
    <Picture>
      <circle
        cx="52"
        cy="72"
        r="34"
        className="fill-coral stroke-ink"
        strokeWidth="3"
      />
      <circle cx="42" cy="66" r="4" className="fill-ink" />
      <circle cx="62" cy="66" r="4" className="fill-ink" />
      <path
        d="M40 80 Q 52 93 64 80"
        className="fill-none stroke-ink"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <motion.g
        variants={POP}
        {...playOnce(isMotionReduced)}
        transition={{ ...SPRING, delay: 0.3 }}
      >
        <path
          d="M96 14 H 142 Q 152 14 152 24 V 46 Q 152 56 142 56 H 112 L 96 68 L 99 56 Q 86 56 86 46 V 24 Q 86 14 96 14 Z"
          className="fill-white stroke-ink"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {[103, 119, 135].map((cx) => (
          <circle key={cx} cx={cx} cy="35" r="4.5" className="fill-ink" />
        ))}
      </motion.g>
    </Picture>
  );
}

const TEN_FRAME = Array.from({ length: 10 }, (_, index) => ({
  x: 15 + (index % 5) * 26,
  y: 34 + Math.floor(index / 5) * 26,
  isFilled: index < 7,
}));

/** Seven counters in a ten-frame, as the maths cards draw a number. */
function LearnPicture({ isMotionReduced }: { isMotionReduced: boolean }) {
  return (
    <Picture>
      {TEN_FRAME.map(({ x, y, isFilled }, index) => (
        <g key={`${x}-${y}`}>
          <rect
            x={x}
            y={y}
            width="26"
            height="26"
            className="fill-white stroke-ink"
            strokeWidth="2.5"
          />
          {isFilled ? (
            <g transform={`translate(${x + 13} ${y + 13})`}>
              <motion.circle
                r="8"
                className="fill-mint stroke-ink"
                strokeWidth="2"
                variants={POP}
                {...playOnce(isMotionReduced)}
                transition={{ ...SPRING, delay: 0.3 + index * 0.1 }}
              />
            </g>
          ) : null}
        </g>
      ))}
    </Picture>
  );
}

/** Three choices, the middle one ticked. */
function QuizPicture({ isMotionReduced }: { isMotionReduced: boolean }) {
  return (
    <Picture>
      {[14, 46, 78].map((y, index) => (
        <g key={y}>
          <rect
            x="18"
            y={y}
            width="124"
            height="26"
            rx="9"
            className={cn(
              "stroke-ink",
              index === 1 ? "fill-mint" : "fill-white",
            )}
            strokeWidth="2.5"
          />
          <line
            x1="34"
            x2={[92, 78, 100][index]}
            y1={y + 13}
            y2={y + 13}
            className="stroke-ink/60"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
      ))}
      <motion.path
        d="M112 59 L120 67 L133 50"
        className="fill-none stroke-ink"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        variants={TRACE}
        {...playOnce(isMotionReduced)}
        transition={{ duration: 0.4, delay: 0.5 }}
      />
    </Picture>
  );
}

const TRACE: Variants = { from: { pathLength: 0 }, to: { pathLength: 1 } };

/** A letter A traced over its dotted guide, the way a tracing lesson plays. */
function PlayPicture({ isMotionReduced }: { isMotionReduced: boolean }) {
  const strokes = ["M50 100 L80 20 L110 100", "M62 70 L98 70"];

  return (
    <Picture>
      {strokes.map((d) => (
        <path
          key={`guide-${d}`}
          d={d}
          className="fill-none stroke-ink/30"
          strokeWidth="10"
          strokeDasharray="2 12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {strokes.map((d, index) => (
        <motion.path
          key={d}
          d={d}
          className="fill-none stroke-grape"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
          variants={TRACE}
          {...playOnce(isMotionReduced)}
          transition={{ duration: 0.9, delay: 0.3 + index, ease: "easeInOut" }}
        />
      ))}
    </Picture>
  );
}

const STAR =
  "M0 -22 L6.5 -7.5 L22 -6.8 L10 3.7 L13.6 19.6 L0 11 L-13.6 19.6 L-10 3.7 L-22 -6.8 L-6.5 -7.5 Z";

const SMALL_STAR: Variants = {
  from: { scale: 0, rotate: -60 },
  to: { scale: 1, rotate: 0 },
};
const BIG_STAR: Variants = {
  from: { scale: 0, rotate: -60 },
  to: { scale: 1.3, rotate: 0 },
};

/** Three stars pop in, one after another, as a finished lesson awards them. */
function StarsPicture({ isMotionReduced }: { isMotionReduced: boolean }) {
  return (
    <Picture>
      {[36, 80, 124].map((x, index) => (
        <g key={x} transform={`translate(${x} ${index === 1 ? 52 : 66})`}>
          <motion.path
            d={STAR}
            className="fill-sunshine stroke-ink"
            strokeWidth="3"
            strokeLinejoin="round"
            variants={index === 1 ? BIG_STAR : SMALL_STAR}
            {...playOnce(isMotionReduced)}
            transition={{ ...SPRING, delay: 0.3 + 0.35 * index }}
          />
        </g>
      ))}
    </Picture>
  );
}
