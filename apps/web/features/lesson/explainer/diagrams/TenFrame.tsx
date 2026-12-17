"use client";

import type { TenFrameSpec } from "@kidlearn/types";
import { useIsMotionReduced } from "@kidlearn/ui";
import { motion } from "motion/react";
import type { DiagramProps } from "./diagram-props";

const CELL = 44;
const GAP = 16;
const FRAME_WIDTH = CELL * 5;
const FRAME_HEIGHT = CELL * 2;

export function TenFrame({ spec, label }: DiagramProps<TenFrameSpec>) {
  const isMotionReduced = useIsMotionReduced();
  const width = FRAME_WIDTH;
  const height = FRAME_HEIGHT * spec.frames + GAP * (spec.frames - 1);
  const split = spec.colourSplit ?? spec.filled;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`-4 -4 ${width + 8} ${height + 8}`}
      preserveAspectRatio="xMidYMid meet"
      className="mx-auto h-auto max-h-[55dvh] w-full max-w-sm"
    >
      {Array.from({ length: spec.frames * 10 }, (_, index) => {
        const frame = Math.floor(index / 10);
        const within = index % 10;
        const cellX = (within % 5) * CELL;
        const cellY =
          frame * (FRAME_HEIGHT + GAP) + Math.floor(within / 5) * CELL;
        const isFilled = index < spec.filled;
        // The second group is a different shape as well as a different colour, so a number bond
        // reads without colour (design.md §2.3).
        const isSecondGroup = isFilled && index >= split;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a cell is its position.
          <g key={index} data-cell={index} data-filled={isFilled || undefined}>
            <rect
              x={cellX}
              y={cellY}
              width={CELL}
              height={CELL}
              className="fill-card stroke-foreground"
              strokeWidth={2}
            />
            {isFilled ? (
              <motion.g
                initial={isMotionReduced ? false : { opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.05 }}
              >
                {isSecondGroup ? (
                  <rect
                    data-group="second"
                    x={cellX + 9}
                    y={cellY + 9}
                    width={CELL - 18}
                    height={CELL - 18}
                    rx={4}
                    className="fill-accent stroke-foreground"
                    strokeWidth={2}
                  />
                ) : (
                  <circle
                    data-group="first"
                    cx={cellX + CELL / 2}
                    cy={cellY + CELL / 2}
                    r={CELL / 2 - 8}
                    className="fill-primary stroke-foreground"
                    strokeWidth={2}
                  />
                )}
              </motion.g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
