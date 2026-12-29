import type { SubjectIcon as SubjectIconKey } from "@kidlearn/types";
import { cn } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import {
  BookOpen,
  FlaskConical,
  Globe,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";

/** A child who cannot read yet knows these three by their own first marks. */
const GLYPHS: Partial<Record<SubjectIconKey, string>> = {
  bangla: "অ",
  english: "Abc",
  numbers: "123",
};

const PICTURES: Partial<Record<SubjectIconKey, LucideIcon>> = {
  science: FlaskConical,
  globe: Globe,
  idea: Lightbulb,
};

// On its own disc: the gradient behind it is content data and may not contrast (design.md §2.3).
const subjectIconVariants = cva(
  "flex shrink-0 items-center justify-center rounded-full bg-card font-display text-card-foreground leading-none",
  {
    variants: {
      size: {
        sm: "size-16 text-2xl [&_svg]:size-9",
        lg: "size-20 text-3xl sm:size-28 sm:text-5xl short:size-20 short:text-3xl [&_svg]:size-11 sm:[&_svg]:size-16 short:[&_svg]:size-11",
      },
    },
    defaultVariants: { size: "lg" },
  },
);

export interface SubjectIconProps
  extends VariantProps<typeof subjectIconVariants> {
  icon: SubjectIconKey;
  className?: string;
}

/** Decorative: the subject's name is always beside it. */
export function SubjectIcon({ icon, size, className }: SubjectIconProps) {
  const glyph = GLYPHS[icon];
  const Picture = PICTURES[icon] ?? BookOpen;

  return (
    <span
      aria-hidden="true"
      className={cn(subjectIconVariants({ size }), className)}
    >
      {glyph ?? <Picture />}
    </span>
  );
}
