import { PAINT } from "./colours";
import { At, Bubble, Letter, Person, Tile } from "./pieces";
import type { ClassDrawings } from "./types";

/** A is for apple. */
function AppleA() {
  return (
    <>
      <At x={80} y={86}>
        <Letter size={104}>A</Letter>
      </At>
      <path
        d="M162 72C150 60 126 66 128 96C130 120 146 138 162 130C178 138 194 120 196 96C198 66 174 60 162 72Z"
        fill={PAINT.accent}
      />
      <path d="M162 72Q160 58 168 48" />
      <path d="M168 58Q178 44 192 50Q184 64 168 58Z" fill={PAINT.white} />
    </>
  );
}

/** Three sounds make a word, and the word is sitting beside them. */
function CatWord() {
  return (
    <>
      <At x={46} y={132}>
        <Tile size={38} letter="c" />
      </At>
      <At x={89} y={132}>
        <Tile size={38} letter="a" />
      </At>
      <At x={132} y={132}>
        <Tile size={38} letter="t" />
      </At>
      <path d="M198 128Q220 124 212 98" />
      <path d="M166 132Q164 84 184 84T202 132Z" fill={PAINT.accent} />
      <path
        d="M162 72L164 44L176 54H192L204 44L206 72Q202 90 184 90T162 72Z"
        fill={PAINT.accent}
      />
      <g fill={PAINT.ink} stroke="none">
        <circle cx={177} cy={69} r={2.6} />
        <circle cx={191} cy={69} r={2.6} />
      </g>
      <path d="M181 77L184 79L187 77" />
    </>
  );
}

/** Looking a word up. */
function Dictionary() {
  return (
    <>
      <path
        d="M74 28H166V132H74Q66 132 66 124V36Q66 28 74 28Z"
        fill={PAINT.accent}
      />
      <path
        d="M66 124Q66 116 74 116H166V132H74Q66 132 66 124Z"
        fill={PAINT.white}
      />
      <path d="M82 28V116M146 124H92" />
      <rect x={94} y={46} width={60} height={46} rx={5} fill={PAINT.white} />
      <At x={124} y={69}>
        <Letter size={34}>Bb</Letter>
      </At>
      <path d="M138 116H152V146L145 139L138 146Z" fill={PAINT.white} />
    </>
  );
}

/** A greeting and a question. */
function Conversation() {
  return (
    <>
      <At x={42} y={132}>
        <Person shirt={PAINT.accent} />
      </At>
      <At x={128} y={132}>
        <Person shirt={PAINT.white} />
      </At>
      <At x={52} y={66}>
        <Bubble fill={PAINT.white} />
      </At>
      <At x={74} y={30}>
        <Letter size={25}>Hi</Letter>
      </At>
      <At x={140} y={66}>
        <Bubble fill={PAINT.tint} />
      </At>
      <At x={162} y={30}>
        <Letter size={25}>?</Letter>
      </At>
    </>
  );
}

/** Writing to somebody. */
function LetterHome() {
  return (
    <>
      <path d="M58 78L120 34L182 78V132H58Z" fill={PAINT.accent} />
      <path d="M74 24H166V104H74Z" fill={PAINT.white} />
      <path d="M88 40H118M88 54H152M88 68H152" />
      <path d="M58 78L120 116L182 78V132H58Z" fill={PAINT.tint} />
      <path d="M58 132L104 106M182 132L136 106" />
    </>
  );
}

export const ENGLISH: ClassDrawings = {
  CLASS_1: AppleA,
  CLASS_2: CatWord,
  CLASS_3: Dictionary,
  CLASS_4: Conversation,
  CLASS_5: LetterHome,
};
