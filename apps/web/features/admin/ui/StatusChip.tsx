import type { ContentStatusValue } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

export const chipVariants = cva(
  "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 font-medium text-[11px] uppercase tracking-[0.04em]",
  {
    variants: {
      tone: {
        live: "bg-success/15 text-success",
        quiet: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { tone: "quiet" },
  },
);

export type ChipTone = NonNullable<VariantProps<typeof chipVariants>["tone"]>;

export function Chip({
  tone,
  children,
}: {
  tone?: ChipTone;
  children: ReactNode;
}) {
  return <span className={cn(chipVariants({ tone }))}>{children}</span>;
}

const TONE_BY_STATUS: Record<ContentStatusValue, ChipTone> = {
  published: "live",
  draft: "quiet",
};

const LABELS: Record<ContentStatusValue, string> = {
  draft: "Draft",
  published: "Published",
};

export function StatusChip({ status }: { status: ContentStatusValue }) {
  return <Chip tone={TONE_BY_STATUS[status]}>{LABELS[status]}</Chip>;
}

export { LABELS as CONTENT_STATUS_LABELS };
