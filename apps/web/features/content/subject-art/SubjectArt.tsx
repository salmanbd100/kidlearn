import type {
  GradeLevelValue,
  SubjectIcon,
  SubjectSummaryResponse,
} from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import {
  SubjectIcon as SubjectIconDisc,
  type SubjectIconProps,
} from "@/features/content/SubjectIcon";
import { BANGLA } from "./bangla";
import { PAINT, subjectAccentStyle } from "./colours";
import { ENGLISH } from "./english";
import { GLOBE } from "./globe";
import { IDEA } from "./idea";
import { NUMBERS } from "./numbers";
import { PLACES } from "./places";
import { SCIENCE } from "./science";
import type { ClassDrawings } from "./types";

/** `book` has none: it is the default of a subject nobody has drawn for yet. */
export const SUBJECT_DRAWINGS: Record<SubjectIcon, ClassDrawings> = {
  bangla: BANGLA,
  english: ENGLISH,
  numbers: NUMBERS,
  science: SCIENCE,
  globe: GLOBE,
  idea: IDEA,
  book: {},
};

export interface SubjectArtProps {
  icon: SubjectIcon;
  gradeLevel: GradeLevelValue;
  palette: SubjectSummaryResponse["palette"];
  /** The plain icon's disc, where nothing is drawn yet. */
  iconSize?: SubjectIconProps["size"];
  className?: string;
}

/**
 * A subject's picture for one class: the class's place with the subject's objects in it, or its plain icon where nothing
 * is drawn yet. Decorative: the subject's name is always beside it.
 */
export function SubjectArt({
  icon,
  gradeLevel,
  palette,
  iconSize,
  className,
}: SubjectArtProps) {
  const Place = PLACES[gradeLevel];
  const Objects = SUBJECT_DRAWINGS[icon][gradeLevel];

  return (
    <span
      aria-hidden="true"
      className={cn("relative block overflow-hidden", className)}
    >
      <svg
        viewBox="0 0 240 160"
        preserveAspectRatio="xMidYMid slice"
        className="block size-full"
        style={subjectAccentStyle(palette)}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <Place />
        {Objects === undefined ? null : (
          <g stroke={PAINT.ink} strokeWidth={2.5}>
            <Objects />
          </g>
        )}
      </svg>
      {Objects === undefined ? (
        <SubjectIconDisc
          icon={icon}
          size={iconSize}
          className="absolute inset-0 m-auto shadow-md"
        />
      ) : null}
    </span>
  );
}
