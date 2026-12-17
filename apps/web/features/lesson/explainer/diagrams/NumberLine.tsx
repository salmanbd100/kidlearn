"use client";

import type { NumberLineSpec } from "@kidlearn/types";
import { cn, useIsMotionReduced } from "@kidlearn/ui";
import { motion } from "motion/react";
import { useId } from "react";
import { formatDiagramNumber } from "../describe-diagram";
import {
  DIAGRAM_FONT,
  DIAGRAM_SVG_CLASS,
  DIAGRAM_WIDTH,
  type DiagramProps,
  labelWidth,
} from "./diagram-props";

const WIDTH = DIAGRAM_WIDTH;
const PAD = 22;
const LINE_Y = 84;

/**
 * Which ticks carry a number. The ends and the marked values always do; the rest are added left to right while they
 * clear every label already placed, so a marked 13 between 12 and 14, or three-digit values, never overlap.
 */
export function labelledTicks(
  ticks: number[],
  marked: Set<number>,
  x: (value: number) => number,
  text: (value: number) => string,
): Set<number> {
  const placed: number[] = [];
  const fits = (value: number) =>
    placed.every(
      (other) =>
        Math.abs(x(value) - x(other)) >=
        (labelWidth(text(value)) + labelWidth(text(other))) / 2,
    );
  const first = ticks[0];
  const last = ticks[ticks.length - 1];
  const required = ticks.filter(
    (value) => value === first || value === last || marked.has(value),
  );
  for (const value of required) placed.push(value);
  for (const value of ticks) {
    if (!placed.includes(value) && fits(value)) placed.push(value);
  }
  return new Set(placed);
}

export function NumberLine({
  spec,
  locale,
  label,
}: DiagramProps<NumberLineSpec>) {
  const isMotionReduced = useIsMotionReduced();
  // Ids are document-wide; the admin preview shows several cards at once.
  const arrowId = `${useId()}-arrow`;
  const ticks = Array.from(
    { length: (spec.max - spec.min) / spec.step + 1 },
    (_, index) => spec.min + index * spec.step,
  );
  const x = (value: number) =>
    PAD + ((value - spec.min) / (spec.max - spec.min)) * (WIDTH - 2 * PAD);
  const marked = new Set([...(spec.marks ?? []), ...(spec.highlight ?? [])]);
  const labelled = labelledTicks(ticks, marked, x, (value) =>
    formatDiagramNumber(value, locale),
  );
  const highlight = new Set(spec.highlight ?? []);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} 120`}
      preserveAspectRatio="xMidYMid meet"
      className={cn(DIAGRAM_SVG_CLASS, "text-foreground")}
    >
      <line
        x1={PAD}
        x2={WIDTH - PAD}
        y1={LINE_Y}
        y2={LINE_Y}
        className="stroke-foreground"
        strokeWidth={3}
        strokeLinecap="round"
      />
      {ticks.map((value) => (
        <g key={value} data-tick={value}>
          <line
            x1={x(value)}
            x2={x(value)}
            y1={LINE_Y - 8}
            y2={LINE_Y + 8}
            className="stroke-foreground"
            strokeWidth={2}
          />
          {highlight.has(value) ? (
            <circle
              data-highlight={value}
              cx={x(value)}
              cy={LINE_Y}
              r={9}
              className="fill-accent stroke-foreground"
              strokeWidth={2}
            />
          ) : null}
          {labelled.has(value) ? (
            <text
              x={x(value)}
              y={LINE_Y + 32}
              textAnchor="middle"
              fontSize={DIAGRAM_FONT}
              className={cn(
                "fill-foreground font-body",
                marked.has(value) && "font-bold",
              )}
            >
              {formatDiagramNumber(value, locale)}
            </text>
          ) : null}
        </g>
      ))}
      {(spec.jumps ?? []).map((jump, index) => {
        const from = x(jump.from);
        const to = x(jump.to);
        const peak = LINE_Y - 22 - Math.min(40, Math.abs(to - from) / 3);
        return (
          <motion.path
            // Two identical hops are still two hops.
            // biome-ignore lint/suspicious/noArrayIndexKey: jumps have no identity beyond their position.
            key={index}
            data-jump={`${jump.from}-${jump.to}`}
            d={`M ${from} ${LINE_Y - 10} Q ${(from + to) / 2} ${peak} ${to} ${LINE_Y - 10}`}
            className="fill-none stroke-primary"
            strokeWidth={3}
            strokeLinecap="round"
            markerEnd={`url(#${CSS.escape(arrowId)})`}
            initial={isMotionReduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, delay: 0.2 + index * 0.4 }}
          />
        );
      })}
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX={8}
          refY={5}
          markerWidth={6}
          markerHeight={6}
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" className="fill-primary" />
        </marker>
      </defs>
    </svg>
  );
}
