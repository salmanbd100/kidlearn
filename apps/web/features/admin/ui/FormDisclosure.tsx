"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

export interface FormDisclosureProps {
  title: string;
  isInitiallyOpen?: boolean;
  /** Opens it, so a message inside is never hidden. */
  hasError?: boolean;
  children: React.ReactNode;
}

/** Fields an author rarely needs, folded away until asked for. */
export function FormDisclosure({
  title,
  isInitiallyOpen = false,
  hasError = false,
  children,
}: FormDisclosureProps) {
  const [isOpen, setIsOpen] = useState(isInitiallyOpen);
  return (
    <details
      open={isOpen || hasError}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className="group rounded-(--radius) border border-border bg-card"
    >
      <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-(--radius) px-3 font-medium text-foreground text-sm hover:bg-muted [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-4 p-3">{children}</div>
    </details>
  );
}
