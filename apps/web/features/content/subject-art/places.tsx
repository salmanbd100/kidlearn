import type { GradeLevelValue } from "@kidlearn/types";
import type { ReactElement } from "react";

/**
 * One place per class, shared by every subject, so a child knows the cards of their own class. A place is a backdrop: one
 * pale colour and a slightly deeper tone of it, no outlines. Objects stand on the ground at y = 132 in the 240 × 160 box.
 */

function Home() {
  return (
    <>
      <rect width={240} height={160} fill="#F2F5ED" />
      <g fill="#E1E9D7">
        <path d="M0 112Q60 88 130 108T240 100V160H0Z" />
        <path d="M180 104V74L204 54L228 74V104Z" />
      </g>
    </>
  );
}

function Market() {
  const scallops = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <>
      <rect width={240} height={160} fill="#F8F4EC" />
      <g fill="#EDE4D4">
        {scallops.map((scallop) => (
          <path
            key={scallop}
            d={`M${scallop * 30} 0H${scallop * 30 + 30}V10a15 10 0 0 1-30 0Z`}
          />
        ))}
        <rect y={132} width={240} height={28} />
        <path d="M8 10H14V132H8ZM226 10H232V132H226Z" />
      </g>
    </>
  );
}

function River() {
  return (
    <>
      <rect width={240} height={160} fill="#EBF2F5" />
      <path d="M0 100Q50 66 104 92T240 80V160H0Z" fill="#DCE8ED" />
      <path
        d="M0 134Q30 128 60 134T120 134T180 134T240 134V160H0Z"
        fill="#CBDDE5"
      />
    </>
  );
}

function Fair() {
  const spokes = [0, 45, 90, 135];
  return (
    <>
      <rect width={240} height={160} fill="#F4F2F7" />
      <path d="M0 132Q120 116 240 132V160H0Z" fill="#E5E1ED" />
      <g fill="none" stroke="#E5E1ED" strokeWidth={5}>
        <circle cx={196} cy={66} r={38} />
        {spokes.map((angle) => (
          <path
            key={angle}
            d="M196 28V104"
            transform={`rotate(${angle} 196 66)`}
          />
        ))}
        <path d="M196 66L180 126M196 66L212 126" />
      </g>
      <path
        d="M10 0H34L22 18ZM44 0H68L56 18ZM78 0H102L90 18ZM112 0H136L124 18Z"
        fill="#E5E1ED"
      />
    </>
  );
}

function City() {
  return (
    <>
      <rect width={240} height={160} fill="#EDEFF5" />
      <path
        d="M0 92H22V66H48V100H66V78H92V108H118V84H142V102H166V72H190V94H214V80H240V160H0Z"
        fill="#DDE1EB"
      />
      <rect y={132} width={240} height={28} fill="#CFD5E2" />
    </>
  );
}

export const PLACES: Record<GradeLevelValue, () => ReactElement> = {
  CLASS_1: Home,
  CLASS_2: Market,
  CLASS_3: River,
  CLASS_4: Fair,
  CLASS_5: City,
};
