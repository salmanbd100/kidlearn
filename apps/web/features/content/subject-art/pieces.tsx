import type { ReactNode } from "react";
import { PAINT } from "./colours";

/** Things more than one drawing uses. Each is drawn around its own 0,0 and placed with `At`. */

export function At({
  x,
  y,
  turn = 0,
  children,
}: {
  x: number;
  y: number;
  turn?: number;
  children: ReactNode;
}) {
  return <g transform={`translate(${x} ${y}) rotate(${turn})`}>{children}</g>;
}

/** Centred on 0,0. Only a letter or very short word the subject itself teaches. */
export function Letter({
  size,
  fill = PAINT.ink,
  children,
}: {
  size: number;
  fill?: string;
  children: string;
}) {
  return (
    <text
      className="font-display"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={size}
      fontWeight={600}
      fill={fill}
      stroke="none"
    >
      {children}
    </text>
  );
}

/** A letter card standing on 0,0. */
export function Tile({
  size,
  letter,
  fill = PAINT.white,
  letterFill,
}: {
  size: number;
  letter: string;
  fill?: string;
  letterFill?: string;
}) {
  return (
    <>
      <rect
        x={-size / 2}
        y={-size}
        width={size}
        height={size}
        rx={7}
        fill={fill}
      />
      <At x={0} y={-size / 2}>
        <Letter size={size * 0.62} fill={letterFill}>
          {letter}
        </Letter>
      </At>
    </>
  );
}

/** Speech, 64 wide, its tail ending at 0,0 on the left, or on the right when `isFlipped`. */
export function Bubble({
  fill,
  isFlipped = false,
}: {
  fill: string;
  isFlipped?: boolean;
}) {
  return (
    <path
      transform={isFlipped ? "scale(-1 1)" : undefined}
      d="M0 0L6-16Q-10-18-10-30V-42Q-10-56 4-56H40Q54-56 54-42V-30Q54-16 40-16H20Z"
      fill={fill}
    />
  );
}

/** Standing on 0,0, 62 tall. For a card that is about people. */
export function Person({ shirt }: { shirt: string }) {
  return (
    <>
      <path d="M-20 0V-16Q-20-32 0-32T20-16V0Z" fill={shirt} />
      <circle cy={-46} r={16} fill={PAINT.white} />
      <path
        d="M-16-46Q-16-62 0-62T16-46Q6-48 0-54Q-6-48-16-46Z"
        fill={PAINT.ink}
      />
      <g fill={PAINT.ink} stroke="none">
        <circle cx={-6} cy={-43} r={2} />
        <circle cx={6} cy={-43} r={2} />
      </g>
      <path d="M-5-37Q0-33 5-37" strokeWidth={2} />
    </>
  );
}
