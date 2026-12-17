import type { BarChartSpec } from "@kidlearn/types";
import { formatDiagramNumber } from "../describe-diagram";
import {
  DIAGRAM_FONT,
  DIAGRAM_SVG_CLASS,
  DIAGRAM_WIDTH,
  type DiagramProps,
  labelWidth,
} from "./diagram-props";

const WIDTH = DIAGRAM_WIDTH;
const AXIS_LEFT = 8;
const LINE_HEIGHT = 24;
const VALUE_BAND = 32;
const PLOT_HEIGHT = 140;

/**
 * Breaks a label into lines that fit `width`, at spaces. SVG text never wraps by itself, and design.md wants label
 * boxes to wrap rather than truncate; a single word wider than the slot stays whole on its own line.
 */
export function wrapLabel(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/u)) {
    const current = lines[lines.length - 1];
    if (current !== undefined && labelWidth(`${current} ${word}`) <= width) {
      lines[lines.length - 1] = `${current} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

export function BarChart({ spec, locale, label }: DiagramProps<BarChartSpec>) {
  const max = spec.max ?? Math.max(...spec.bars.map((bar) => bar.value), 1);
  const slot = (WIDTH - AXIS_LEFT) / spec.bars.length;
  const barWidth = Math.min(56, slot * 0.6);
  // The unit gets its own band above the tallest bar's value, so the two never share a line.
  const plotTop = (spec.unit ? LINE_HEIGHT : 0) + VALUE_BAND;
  const plotBottom = plotTop + PLOT_HEIGHT;
  const labels = spec.bars.map((bar) => wrapLabel(bar.label[locale], slot));
  const lineCount = Math.max(...labels.map((lines) => lines.length));
  const height = plotBottom + 8 + lineCount * LINE_HEIGHT;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      className={DIAGRAM_SVG_CLASS}
    >
      {spec.unit ? (
        <text
          x={WIDTH - 4}
          y={DIAGRAM_FONT}
          textAnchor="end"
          fontSize={DIAGRAM_FONT}
          className="fill-muted-foreground font-body"
        >
          {spec.unit[locale]}
        </text>
      ) : null}
      <line
        x1={AXIS_LEFT}
        x2={WIDTH}
        y1={plotBottom}
        y2={plotBottom}
        className="stroke-foreground"
        strokeWidth={2}
      />
      {spec.bars.map((bar, index) => {
        const barHeight = (bar.value / max) * PLOT_HEIGHT;
        const centre = AXIS_LEFT + slot * index + slot / 2;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: bars have no identity beyond their order.
          <g key={index} data-bar={index}>
            <rect
              x={centre - barWidth / 2}
              y={plotBottom - barHeight}
              width={barWidth}
              height={barHeight}
              rx={4}
              className="fill-primary stroke-foreground"
              strokeWidth={2}
            />
            {/* The value is written on every bar, so reading one never depends on the axis or colour. */}
            <text
              x={centre}
              y={plotBottom - barHeight - 8}
              textAnchor="middle"
              fontSize={DIAGRAM_FONT}
              className="fill-foreground font-body font-bold"
            >
              {formatDiagramNumber(bar.value, locale)}
            </text>
            <text
              data-bar-label={index}
              x={centre}
              y={plotBottom + LINE_HEIGHT}
              textAnchor="middle"
              fontSize={DIAGRAM_FONT}
              className="fill-foreground font-body"
            >
              {labels[index]?.map((line, lineIndex) => (
                <tspan
                  // biome-ignore lint/suspicious/noArrayIndexKey: a wrapped line is identified by its position.
                  key={lineIndex}
                  x={centre}
                  dy={lineIndex === 0 ? 0 : LINE_HEIGHT}
                >
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
