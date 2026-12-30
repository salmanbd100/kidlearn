import { Check } from "lucide-react";

/** Past this many lessons the marks no longer fit a tile, and a child cannot count them at a glance. */
const MAX_MARKS = 6;

export interface SubjectProgressProps {
  done: number;
  total: number;
}

/** One tick for each finished lesson, or a bar when there are many. Decorative: "2 of 5 done" is written beside it. */
export function SubjectProgress({ done, total }: SubjectProgressProps) {
  if (total > MAX_MARKS) {
    return (
      <span
        aria-hidden="true"
        data-testid="progress-bar"
        className="block h-4 w-full max-w-48 overflow-hidden rounded-pill border-2 border-foreground bg-card"
      >
        <span
          className="block size-full origin-left bg-foreground"
          style={{ transform: `scaleX(${done / total})` }}
        />
      </span>
    );
  }

  const lessons = Array.from({ length: total }, (_, index) => index + 1);
  return (
    <span
      aria-hidden="true"
      className="flex flex-wrap justify-center gap-1 @2xs:justify-start"
    >
      {lessons.map((lesson) =>
        lesson <= done ? (
          <span
            key={lesson}
            data-testid="progress-done"
            className="flex size-5 items-center justify-center rounded-pill bg-foreground text-background"
          >
            <Check className="size-3.5" strokeWidth={4} />
          </span>
        ) : (
          <span
            key={lesson}
            className="size-5 rounded-pill border-2 border-foreground bg-card"
          />
        ),
      )}
    </span>
  );
}
