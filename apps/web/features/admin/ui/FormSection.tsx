import { cn } from "@kidlearn/ui";
import { useId } from "react";

export interface FormSectionProps {
  title: string;
  hint?: string;
  error?: string;
  /** Controls that act on the whole section, drawn beside its title. */
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** One group of fields in a CMS form. */
export function FormSection({
  title,
  hint,
  error,
  actions,
  className,
  children,
}: FormSectionProps) {
  const titleId = useId();
  const hintId = useId();
  return (
    <fieldset
      // Not a `<legend>`: it sits on the border and cannot share a row with the actions.
      aria-labelledby={titleId}
      aria-describedby={hint ? hintId : undefined}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-(--radius) border border-border p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <p id={titleId} className="font-semibold text-foreground text-sm">
            {title}
          </p>
          {hint ? (
            <p id={hintId} className="text-muted-foreground text-xs">
              {hint}
            </p>
          ) : null}
        </div>
        {actions}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** English and Bangla of the same text, side by side once there is room. */
export function LocalePair({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}
