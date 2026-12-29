export interface FormFooterProps {
  error?: string;
  /** Why the save is not available yet, or what it will do. */
  note?: string;
  children: React.ReactNode;
}

/** The buttons of a form in a dialog, kept in view while the fields scroll. */
export function FormFooter({ error, note, children }: FormFooterProps) {
  return (
    // `-bottom-6` and `-mb-6` cancel the dialog's `p-6`, so nothing shows beneath the bar.
    <footer className="sticky -bottom-6 z-10 -mb-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-border border-t bg-card py-4">
      {error ? (
        <p role="alert" className="mr-auto text-destructive text-sm">
          {error}
        </p>
      ) : note ? (
        <p className="mr-auto text-muted-foreground text-xs">{note}</p>
      ) : null}
      <div className="flex gap-2">{children}</div>
    </footer>
  );
}
