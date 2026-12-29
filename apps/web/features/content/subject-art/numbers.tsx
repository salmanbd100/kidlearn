import { PAINT } from "./colours";
import type { ClassDrawings } from "./types";

/** One, two, three: each step is one more. */
function CountingSteps() {
  return (
    <>
      <rect x={60} y={100} width={32} height={32} rx={3} fill={PAINT.white} />
      <rect x={104} y={68} width={32} height={64} rx={3} fill={PAINT.tint} />
      <rect x={148} y={36} width={32} height={96} rx={3} fill={PAINT.accent} />
      <path d="M104 100H136M148 68H180M148 100H180" />
    </>
  );
}

/** Three plates of two: equal groups. */
function EqualGroups() {
  return (
    <>
      {[56, 120, 184].map((x) => (
        <g key={x}>
          <circle cx={x - 12} cy={107} r={12} fill={PAINT.accent} />
          <circle cx={x + 12} cy={107} r={12} fill={PAINT.accent} />
          <path d={`M${x - 12} 95q1-7 6-9M${x + 12} 95q1-7 6-9`} />
          <path
            d={`M${x - 28} 119H${x + 28}Q${x + 24} 132 ${x + 14} 132H${x - 14}Q${x - 24} 132 ${x - 28} 119Z`}
            fill={PAINT.white}
          />
        </g>
      ))}
    </>
  );
}

/** Circle, triangle, square. */
function Shapes() {
  return (
    <>
      <circle cx={50} cy={104} r={28} fill={PAINT.tint} />
      <path d="M120 32L158 132H82Z" fill={PAINT.accent} />
      <rect x={166} y={76} width={56} height={56} rx={3} fill={PAINT.white} />
    </>
  );
}

/** The same quarter, in a circle and in a bar. */
function SameQuarter() {
  return (
    <>
      <circle cx={70} cy={86} r={44} fill={PAINT.white} />
      <path d="M70 86V42A44 44 0 0 1 114 86Z" fill={PAINT.accent} />
      <path d="M70 42V130M26 86H114" />
      <rect x={132} y={68} width={88} height={36} rx={3} fill={PAINT.white} />
      <rect x={132} y={68} width={22} height={36} rx={3} fill={PAINT.accent} />
      <path d="M154 68V104M176 68V104M198 68V104" />
    </>
  );
}

/** Reading a chart. */
function Chart() {
  return (
    <>
      <rect x={74} y={96} width={24} height={36} fill={PAINT.white} />
      <rect x={108} y={76} width={24} height={56} fill={PAINT.tint} />
      <rect x={142} y={42} width={24} height={90} fill={PAINT.accent} />
      <rect x={176} y={66} width={24} height={66} fill={PAINT.white} />
      <path d="M54 26V132H212M48 106H54M48 80H54M48 54H54" />
    </>
  );
}

export const NUMBERS: ClassDrawings = {
  CLASS_1: CountingSteps,
  CLASS_2: EqualGroups,
  CLASS_3: Shapes,
  CLASS_4: SameQuarter,
  CLASS_5: Chart,
};
