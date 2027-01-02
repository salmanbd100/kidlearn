"use client";

import { Button, cn } from "@kidlearn/ui";
import { ArrowDown } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { OPEN_LESSONS_HASH } from "../open-lesson-links";
import { useIsMotionReducedAfterHydration } from "../use-is-motion-reduced-after-hydration";
import { useSiteTranslation } from "../use-site-translation";

const ANSWERS = ["top", "bottom", "same"] as const;
type Answer = (typeof ANSWERS)[number];

const MARBLES = 6;
const CENTRE = 180;
const TOP_Y = 34;
const BOTTOM_Y = 126;

/** Same count, different spacing: the trap of the Class 1 lesson "More and less". */
const ROWS = [
  { y: TOP_Y, gap: 38, fill: "fill-sunshine" },
  { y: BOTTOM_Y, gap: 62, fill: "fill-coral" },
] as const;

function marbleX(index: number, gap: number): number {
  return CENTRE + (index - (MARBLES - 1) / 2) * gap;
}

export function HeroPuzzle() {
  const { t } = useSiteTranslation();
  const [answer, setAnswer] = useState<Answer>();
  const isSolved = answer === "same";

  return (
    <div className="@container flex flex-col gap-4 rounded-xl bg-card p-5 text-card-foreground shadow-lg sm:p-7">
      <div>
        <h2 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">
          {t("home.puzzle.question")}
        </h2>
        <p className="text-lg text-muted-foreground">{t("home.puzzle.hint")}</p>
      </div>

      <Marbles
        label={t("home.puzzle.picture")}
        isJoined={answer !== undefined}
      />

      {/* By the card's own width: on a tablet the card is half the page, and Bangla needs the room. */}
      <div className="grid gap-3 @[26rem]:grid-cols-3">
        {ANSWERS.map((key) => (
          <Button
            key={key}
            type="button"
            size="kidPrimary"
            variant={answer === key && isSolved ? "success" : "outline"}
            aria-pressed={answer === key}
            className="px-3"
            onClick={() => setAnswer(key)}
          >
            {t(`home.puzzle.${key}`)}
          </Button>
        ))}
      </div>

      {/* Always here and two lines tall, so an answer is announced and the page does not jump. */}
      <p role="status" className="min-h-[3lh] text-lg @[26rem]:min-h-[2lh]">
        {answer === undefined
          ? null
          : t(isSolved ? "home.puzzle.right" : "home.puzzle.wrong")}
      </p>

      {isSolved ? (
        <Button asChild size="kid" variant="accent" className="self-start">
          <a href={OPEN_LESSONS_HASH}>
            {t("home.puzzle.next")}
            <ArrowDown aria-hidden="true" />
          </a>
        </Button>
      ) : null}
    </div>
  );
}

function Marbles({ label, isJoined }: { label: string; isJoined: boolean }) {
  const isMotionReduced = useIsMotionReducedAfterHydration();

  return (
    <svg role="img" aria-label={label} viewBox="0 0 360 160" className="w-full">
      {isJoined
        ? Array.from({ length: MARBLES }, (_, index) => (
            <motion.path
              // biome-ignore lint/suspicious/noArrayIndexKey: a pair is its position.
              key={index}
              data-testid="marble-pair"
              d={`M${marbleX(index, ROWS[0].gap)} ${TOP_Y} L${marbleX(index, ROWS[1].gap)} ${BOTTOM_Y}`}
              className="fill-none stroke-foreground"
              strokeWidth={4}
              strokeLinecap="round"
              initial={isMotionReduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.3, delay: index * 0.18 }}
            />
          ))
        : null}
      {ROWS.map(({ y, gap, fill }) => (
        <g key={y}>
          {Array.from({ length: MARBLES }, (_, index) => (
            <Marble
              // biome-ignore lint/suspicious/noArrayIndexKey: a marble is its position.
              key={index}
              x={marbleX(index, gap)}
              y={y}
              fill={fill}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

function Marble({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={16} className={cn(fill, "stroke-ink")} strokeWidth={2.5} />
      {/* The twist of colour inside a glass marble. */}
      <path
        d="M-9 9 Q -8 -7 9 -9 Q 7 8 -9 9 Z"
        className="fill-white/85 stroke-none"
      />
    </g>
  );
}
