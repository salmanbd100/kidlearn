import { cn } from "@kidlearn/ui";
import {
  type DraftTextField,
  presentLocales,
  REVIEW_TARGET_CLASS,
  textAnchor,
} from "@/features/admin/review/draft-paths";

/** The draft's own words where no richer preview shows them, so an AI review issue about them has somewhere to point. */
export function DraftTextPreview({ fields }: { fields: DraftTextField[] }) {
  if (fields.length === 0) return null;
  return (
    <section aria-label="Draft text" className="flex flex-col gap-2">
      <h2 className="font-medium text-foreground text-sm">
        Text as the AI wrote it
      </h2>
      <ul className="flex flex-col gap-2">
        {fields.map(({ path, text }) => (
          <li
            key={path}
            id={textAnchor(path)}
            className={cn(
              REVIEW_TARGET_CLASS,
              "flex flex-col gap-1 rounded-(--radius) border border-border bg-card p-3 text-card-foreground text-sm",
            )}
          >
            <span className="font-mono text-muted-foreground text-xs">
              {path}
            </span>
            {presentLocales(text).map((locale) => (
              <p key={locale} lang={locale}>
                {text[locale]}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
