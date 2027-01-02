import { cn } from "@kidlearn/ui";
import type { ReactNode } from "react";

/** A strip across the whole window whose content keeps the page's width. */
export function SiteBand({
  id,
  labelledBy,
  className,
  children,
}: {
  id?: string;
  labelledBy?: string;
  /** The strip's own colour. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("scroll-mt-4 py-12 md:py-20", className)}
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">{children}</div>
    </section>
  );
}
