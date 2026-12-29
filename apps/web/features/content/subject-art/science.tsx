import { PAINT } from "./colours";
import type { ClassDrawings } from "./types";

/** Seed, seedling, plant. */
function Growing() {
  return (
    <>
      <path d="M30 118H210" />
      <ellipse cx={60} cy={132} rx={11} ry={8} fill={PAINT.white} />
      <path d="M118 134V92M180 134V42" />
      <path
        d="M118 98Q100 98 96 80Q116 78 118 98ZM118 98Q136 98 140 80Q120 78 118 98Z"
        fill={PAINT.tint}
      />
      <path
        d="M180 106Q152 106 146 82Q178 78 180 106ZM180 90Q208 90 214 66Q182 62 180 90ZM180 64Q160 58 160 36Q182 36 180 64Z"
        fill={PAINT.accent}
      />
    </>
  );
}

/** A closed circuit lights the lamp. */
function Circuit() {
  return (
    <>
      <path d="M78 116H52V70H108M132 70H188V116H146" />
      <rect x={78} y={100} width={60} height={32} rx={4} fill={PAINT.white} />
      <path
        d="M78 104Q78 100 82 100H112V132H82Q78 132 78 128Z"
        fill={PAINT.accent}
      />
      <path d="M138 110H146V122H138M122 116H130M126 112V120" />
      <path
        d="M110 70V62C110 54 98 50 98 36A22 22 0 0 1 142 36C142 50 130 54 130 62V70Z"
        fill={PAINT.tint}
      />
      <path d="M110 70H130V78H110ZM112 54L116 40L120 48L124 40L128 54" />
      <path d="M84 36H76M156 36H164M92 14L88 8M148 14L152 8" />
    </>
  );
}

/** Planets going round the sun. */
function Orbits() {
  return (
    <g transform="rotate(-20 120 80)">
      <ellipse cx={120} cy={80} rx={58} ry={34} />
      <ellipse cx={120} cy={80} rx={98} ry={58} />
      <circle cx={120} cy={80} r={17} fill={PAINT.accent} />
      <circle cx={66} cy={92} r={8} fill={PAINT.white} />
      <circle cx={200} cy={46} r={13} fill={PAINT.tint} />
      <circle cx={96} cy={136} r={10} fill={PAINT.white} />
    </g>
  );
}

export const SCIENCE: ClassDrawings = {
  CLASS_3: Growing,
  CLASS_4: Circuit,
  CLASS_5: Orbits,
};
