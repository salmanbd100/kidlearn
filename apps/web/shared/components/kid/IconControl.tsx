import { cn } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

const iconControlVariants = cva(
  "inline-flex shrink-0 items-center justify-center rounded-pill transition-colors touch-manipulation focus-ring",
  {
    variants: {
      tone: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        // Beside a screen's main button: plainly a button, and plainly the second one.
        raised:
          "border-2 border-b-4 border-border bg-card text-foreground shadow-md hover:bg-muted",
        // For a way out rather than a way on: present, but not inviting.
        quiet: "text-muted-foreground hover:text-foreground",
      },
      size: {
        // 48px kid floor; a screen's primary action (the reader's next page) keeps 64px (design.md §7).
        default: "min-h-12 min-w-12",
        primary: "min-h-16 min-w-16",
      },
    },
    defaultVariants: { tone: "secondary", size: "default" },
  },
);

export interface IconControlProps
  extends VariantProps<typeof iconControlVariants> {
  label: string;
  isPressed?: boolean;
  /** For a control that makes a sound of its own, such as a speaker or a page turn. */
  hasOwnSound?: boolean;
  onPress: () => void;
  children: ReactNode;
}

export function IconControl({
  label,
  tone,
  size,
  isPressed,
  hasOwnSound = false,
  onPress,
  children,
}: IconControlProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isPressed}
      data-tap-sound={hasOwnSound ? "off" : undefined}
      className={cn(iconControlVariants({ tone, size }))}
      onClick={onPress}
    >
      {children}
    </button>
  );
}
