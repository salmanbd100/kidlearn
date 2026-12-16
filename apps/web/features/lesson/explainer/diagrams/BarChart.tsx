import type { BarChartSpec } from "@kidlearn/types";
import { formatDiagramNumber } from "../describe-diagram";
import type { DiagramProps } from "./diagram-props";

const WIDTH = 320;
const HEIGHT = 220;
const AXIS_LEFT = 8;
const PLOT_TOP = 28;
const PLOT_BOTTOM = 180;

export function BarChart({ spec, locale, label }: DiagramProps<BarChartSpec>) {
  const max = spec.max ?? Math.max(...spec.bars.map((bar) => bar.value), 1);
  const slot = (WIDTH - AXIS_LEFT) / spec.bars.length;
  const barWidth = Math.min(56, slot * 0.6);
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-auto w-full"
    >
      <line
        x1={AXIS_LEFT}
        x2={WIDTH}
        y1={PLOT_BOTTOM}
        y2={PLOT_BOTTOM}
        className="stroke-foreground"
        strokeWidth={2}
      />
      {spec.bars.map((bar, index) => {
        const height = (bar.value / max) * plotHeight;
        const centre = AXIS_LEFT + slot * index + slot / 2;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: bars have no identity beyond their order.
          <g key={index} data-bar={index}>
            <rect
              x={centre - barWidth / 2}
              y={PLOT_BOTTOM - height}
              width={barWidth}
              height={height}
              rx={4}
              className="fill-primary stroke-foreground"
              strokeWidth={2}
            />
            {/* The value is written on every bar, so reading one never depends on the axis or colour. */}
            <text
              x={centre}
              y={PLOT_BOTTOM - height - 8}
              textAnchor="middle"
              fontSize={18}
              className="fill-foreground font-body font-bold"
            >
              {formatDiagramNumber(bar.value, locale)}
            </text>
            <text
              x={centre}
              y={PLOT_BOTTOM + 26}
              textAnchor="middle"
              fontSize={18}
              className="fill-foreground font-body"
            >
              {bar.label[locale]}
            </text>
          </g>
        );
      })}
      {spec.unit ? (
        <text
          x={WIDTH - 4}
          y={18}
          textAnchor="end"
          fontSize={18}
          className="fill-muted-foreground font-body"
        >
          {spec.unit[locale]}
        </text>
      ) : null}
    </svg>
  );
}
