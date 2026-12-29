import { PAINT } from "./colours";
import { At, Bubble, Letter, Tile } from "./pieces";
import type { ClassDrawings } from "./types";

/** The first letter, on a slate. */
function Slate() {
  return (
    <>
      <path d="M112 24a8 8 0 0 1 16 0V32H112Z" fill={PAINT.white} />
      <rect x={70} y={32} width={100} height={100} rx={6} fill={PAINT.white} />
      <rect x={80} y={42} width={80} height={80} rx={2} fill={PAINT.accent} />
      <path d="M182 128H208" strokeWidth={8} />
      <path d="M182 128H208" stroke={PAINT.white} strokeWidth={4} />
      <At x={120} y={82}>
        <Letter size={56} fill={PAINT.white}>
          অ
        </Letter>
      </At>
    </>
  );
}

/** Letters in their order. */
function LetterRow() {
  return (
    <>
      <At x={62} y={132}>
        <Tile size={52} letter="ক" />
      </At>
      <At x={120} y={132}>
        <Tile
          size={52}
          letter="খ"
          fill={PAINT.accent}
          letterFill={PAINT.white}
        />
      </At>
      <At x={178} y={132}>
        <Tile size={52} letter="গ" />
      </At>
    </>
  );
}

/** Reading a page. */
function Reading() {
  return (
    <>
      <path d="M42 46H198V130H42Z" fill={PAINT.accent} />
      <path
        d="M120 50Q86 30 50 40V120Q86 110 120 126Q154 110 190 120V40Q154 30 120 50Z"
        fill={PAINT.white}
      />
      <path d="M120 50V126M137 66Q156 58 175 60M137 82Q156 74 175 76M137 98Q154 91 164 92" />
      <At x={85} y={78}>
        <Letter size={44} fill={PAINT.accent}>
          ক
        </Letter>
      </At>
    </>
  );
}

/** Speaking, and listening to the answer. */
function Speaking() {
  return (
    <>
      <At x={46} y={100}>
        <g transform="scale(1.5)" strokeWidth={1.7}>
          <Bubble fill={PAINT.accent} />
        </g>
      </At>
      <At x={79} y={46}>
        <Letter size={42} fill={PAINT.white}>
          আ
        </Letter>
      </At>
      <At x={196} y={132}>
        <g transform="scale(1.3)" strokeWidth={1.9}>
          <Bubble fill={PAINT.white} isFlipped />
        </g>
      </At>
      <path d="M142 78H192M142 92H176" />
    </>
  );
}

/** Writing one's own page. */
function Writing() {
  return (
    <>
      <path d="M58 24H138L156 42V132H58Z" fill={PAINT.white} />
      <path d="M138 24V42H156" />
      <At x={88} y={58}>
        <Letter size={38} fill={PAINT.accent}>
          ঋ
        </Letter>
      </At>
      <path d="M112 60H140M74 88H140M74 102H140M74 116H112" />
      <path d="M130 116L138 94L184 48L198 62L152 108Z" fill={PAINT.accent} />
      <path d="M138 94L152 108M176 56L190 70" />
    </>
  );
}

export const BANGLA: ClassDrawings = {
  CLASS_1: Slate,
  CLASS_2: LetterRow,
  CLASS_3: Reading,
  CLASS_4: Speaking,
  CLASS_5: Writing,
};
