import { PAINT } from "./colours";
import type { ClassDrawings } from "./types";

/** Looking closely at the things around us. */
function LookingClosely() {
  return (
    <>
      <path d="M146 100L178 132" strokeWidth={11} />
      <circle cx={112} cy={70} r={46} fill={PAINT.white} />
      <path
        d="M86 96C78 62 102 44 138 46C140 78 122 104 86 96Z"
        fill={PAINT.accent}
      />
      <path d="M78 104L126 58M98 85V66M110 74V60M104 80H122" />
    </>
  );
}

/** The magpie robin, Bangladesh's national bird. */
function MagpieRobin() {
  return (
    <>
      <path d="M36 126Q110 112 206 122" strokeWidth={6} />
      <path
        d="M176 118Q184 98 206 98Q204 118 176 118ZM58 122Q48 104 58 90Q74 104 58 122Z"
        fill={PAINT.accent}
      />
      <path d="M112 118V106M126 118V106" />
      <path d="M138 82L186 42L176 72L146 98Z" fill={PAINT.ink} />
      <path
        d="M82 60C76 92 98 110 122 108C146 106 154 92 146 78C130 74 116 66 112 48Z"
        fill={PAINT.white}
      />
      <path
        d="M80 64C72 40 94 28 108 38C116 44 116 58 124 66C136 74 148 76 148 86C130 98 112 90 106 76C98 84 86 80 80 64Z"
        fill={PAINT.ink}
      />
      <path d="M116 78Q128 88 142 86" stroke={PAINT.white} />
      <path d="M80 50L62 54L79 58Z" fill={PAINT.ink} />
      <circle cx={92} cy={48} r={3.5} fill={PAINT.white} stroke="none" />
    </>
  );
}

/** A sailing boat on a river of Bangladesh. */
function RiverBoat() {
  return (
    <>
      <path d="M118 108V22" />
      <path d="M124 28Q174 54 172 98H124Z" fill={PAINT.accent} />
      <path d="M112 42Q82 64 78 98H112Z" fill={PAINT.white} />
      <path
        d="M40 106Q120 116 206 100Q190 136 154 136H88Q54 136 40 106Z"
        fill={PAINT.white}
      />
      <path d="M56 121Q120 128 192 117" />
    </>
  );
}

/** One more fact fits with what you already know. */
function Puzzle() {
  return (
    <>
      <path
        d="M56 40H100V54A9 9 0 1 1 100 72V86H86A9 9 0 1 0 68 86H56Z"
        fill={PAINT.white}
      />
      <path
        d="M56 86H68A9 9 0 1 1 86 86H100V100A9 9 0 1 0 100 118V132H56Z"
        fill={PAINT.tint}
      />
      <path
        d="M100 86H114A9 9 0 1 1 132 86H146V132H100V118A9 9 0 1 1 100 100Z"
        fill={PAINT.white}
      />
      <path
        d="M118 28H164V74H150A9 9 0 1 0 132 74H118V60A9 9 0 1 1 118 42Z"
        fill={PAINT.accent}
      />
    </>
  );
}

/** Finding out what is far away. */
function Telescope() {
  return (
    <>
      <path d="M108 90L82 132M108 90L134 132M108 90V132" />
      <path d="M54 94L62 114L104 98L96 78Z" fill={PAINT.white} />
      <path d="M94 74L104 102L160 80L148 50Z" fill={PAINT.accent} />
      <path d="M146 44L164 86" strokeWidth={7} />
      <path
        d="M204 22L208 34L220 38L208 42L204 54L200 42L188 38L200 34Z"
        fill={PAINT.white}
      />
      <circle cx={170} cy={24} r={2.5} fill={PAINT.ink} stroke="none" />
      <circle cx={216} cy={72} r={2.5} fill={PAINT.ink} stroke="none" />
    </>
  );
}

export const IDEA: ClassDrawings = {
  CLASS_1: LookingClosely,
  CLASS_2: MagpieRobin,
  CLASS_3: RiverBoat,
  CLASS_4: Puzzle,
  CLASS_5: Telescope,
};
