"use client";

import type { FractionBarSpec } from "@kidlearn/types";
import { useId } from "react";
import { formatDiagramNumber } from "../describe-diagram";
import {
  DIAGRAM_FONT,
  DIAGRAM_SVG_CLASS,
  DIAGRAM_WIDTH,
  type DiagramProps,
} from "./diagram-props";

const WIDTH = DIAGRAM_WIDTH;
// Leaves room on the right for "12/12" at the label size.
const BAR_WIDTH = 236;
const BAR_HEIGHT = 44;
const ROW = 64;

export function FractionBar({
  spec,
  locale,
  label,
}: DiagramProps<FractionBarSpec>) {
  // Ids are document-wide; the admin preview shows several cards at once.
  const hatchId = `${useId()}-hatch`;
  const bars = [
    { parts: spec.parts, shaded: spec.shaded },
    ...(spec.compareWith ? [spec.compareWith] : []),
  ];

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} ${bars.length * ROW}`}
      preserveAspectRatio="xMidYMid meet"
      className={DIAGRAM_SVG_CLASS}
    >
      <defs>
        {/* Shading carries a hatch as well as a colour (design.md §2.3). */}
        <pattern
          id={hatchId}
          width={8}
          height={8}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={8}
            className="stroke-foreground"
            strokeWidth={2}
          />
        </pattern>
      </defs>
      {bars.map((bar, row) => {
        const partWidth = BAR_WIDTH / bar.parts;
        const y = row * ROW + 8;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the main bar, then the one it is compared with.
          <g key={row} data-bar={row}>
            {Array.from({ length: bar.parts }, (_, part) => {
              const isShaded = part < bar.shaded;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: a part is its position.
                <g key={part} data-shaded={isShaded || undefined}>
                  <rect
                    x={part * partWidth}
                    y={y}
                    width={partWidth}
                    height={BAR_HEIGHT}
                    className={isShaded ? "fill-primary" : "fill-card"}
                  />
                  {isShaded ? (
                    <rect
                      x={part * partWidth}
                      y={y}
                      width={partWidth}
                      height={BAR_HEIGHT}
                      fill={`url(#${CSS.escape(hatchId)})`}
                      opacity={0.35}
                    />
                  ) : null}
                  <rect
                    x={part * partWidth}
                    y={y}
                    width={partWidth}
                    height={BAR_HEIGHT}
                    className="fill-none stroke-foreground"
                    strokeWidth={2}
                  />
                </g>
              );
            })}
            <text
              x={BAR_WIDTH + 12}
              y={y + BAR_HEIGHT / 2 + 7}
              fontSize={DIAGRAM_FONT}
              className="fill-foreground font-body font-bold"
            >
              {`${formatDiagramNumber(bar.shaded, locale)}/${formatDiagramNumber(bar.parts, locale)}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
