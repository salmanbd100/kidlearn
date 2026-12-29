import { PAINT } from "./colours";
import type { ClassDrawings } from "./types";

/** The water lily, Bangladesh's national flower. */
function WaterLily() {
  return (
    <>
      <path
        d="M36 128Q36 114 76 114T116 128Q100 138 76 138T36 128Z"
        fill={PAINT.tint}
      />
      <path
        d="M136 130Q136 118 172 118T208 130Q196 140 172 140T136 130Z"
        fill={PAINT.tint}
      />
      <path
        d="M120 122Q66 122 56 84Q96 84 120 122ZM120 122Q174 122 184 84Q144 84 120 122Z"
        fill={PAINT.white}
      />
      <path
        d="M120 122Q74 98 80 58Q114 78 120 122ZM120 122Q166 98 160 58Q126 78 120 122Z"
        fill={PAINT.white}
      />
      <path d="M120 122Q94 80 120 40Q146 80 120 122Z" fill={PAINT.accent} />
    </>
  );
}

/** Following a route on a map. */
function MapRoute() {
  return (
    <>
      <path
        d="M42 48L94 34L146 48L198 34V118L146 132L94 118L42 132Z"
        fill={PAINT.white}
      />
      <path d="M94 34L146 48V132L94 118Z" fill={PAINT.tint} />
      <path d="M58 112Q82 84 108 98T160 92" strokeDasharray="2 9" />
      <path
        d="M168 92Q148 68 148 56A20 20 0 0 1 188 56Q188 68 168 92Z"
        fill={PAINT.accent}
      />
      <circle cx={168} cy={56} r={7} fill={PAINT.white} />
    </>
  );
}

/** The world, with its lines of latitude and longitude. */
function Globe() {
  return (
    <>
      <path d="M92 132H148M120 132V120" />
      <path d="M84 26A54 54 0 1 0 164 104" />
      <circle cx={120} cy={66} r={44} fill={PAINT.white} />
      <path
        d="M80 48Q92 26 114 23Q124 34 112 44T98 62Q86 62 80 48ZM126 60Q146 48 162 56Q168 78 150 98Q136 96 136 82T126 60Z"
        fill={PAINT.accent}
      />
      <path
        d="M120 22V110M76 66H164M120 22Q88 66 120 110M120 22Q152 66 120 110"
        strokeWidth={1.5}
      />
    </>
  );
}

export const GLOBE: ClassDrawings = {
  CLASS_3: WaterLily,
  CLASS_4: MapRoute,
  CLASS_5: Globe,
};
