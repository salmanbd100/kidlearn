import { Check } from "lucide-react";

/** The tick on the corner of a finished lesson or subject. Decorative: the card's own label says it is finished. */
export function FinishedBadge() {
  return (
    <span
      aria-hidden="true"
      data-testid="finished-badge"
      className="absolute -top-2 -right-2 z-10 flex size-10 items-center justify-center rounded-pill border-2 border-card bg-success text-success-foreground shadow-md"
    >
      <Check className="size-6" strokeWidth={3} />
    </span>
  );
}
