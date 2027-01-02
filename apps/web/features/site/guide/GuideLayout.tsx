"use client";

import { cn } from "@kidlearn/ui";
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useSiteTranslation } from "../use-site-translation";
import { GuideDocLink } from "./GuideDocLink";

export interface GuideSection {
  id: string;
  titleKey: string;
  /** Relative to `document/`, with an optional `#anchor`. */
  docPath?: string;
  content: ReactNode;
}

// Brand hues as art behind ink text (design.md §2.2); each page's colour tells a visitor which one they are on.
const bandVariants = cva("py-10 md:py-16", {
  variants: {
    tone: {
      mint: "bg-mint",
      grape: "bg-grape/30",
      sky: "bg-sky",
      sunshine: "bg-sunshine",
    },
  },
});

const PAGE = "mx-auto w-full max-w-6xl px-4 sm:px-8";

/** The frame every guide shares; the contents list and the anchors come from one array, so they cannot drift. */
export function GuideLayout({
  tone,
  Icon,
  noteKey,
  titleKey,
  leadKey,
  sections,
}: {
  tone: NonNullable<VariantProps<typeof bandVariants>["tone"]>;
  /** Decorative, beside the title. */
  Icon: LucideIcon;
  /** A line under the lead, such as the date of the last change. */
  noteKey?: string;
  titleKey: string;
  leadKey: string;
  sections: readonly GuideSection[];
}) {
  const { t } = useSiteTranslation();

  return (
    <article>
      <header className={bandVariants({ tone })}>
        <div className={cn(PAGE, "flex items-center justify-between gap-12")}>
          <div className="flex max-w-[46rem] flex-col gap-4">
            <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] font-bold leading-[1.1] text-balance">
              {t(titleKey)}
            </h1>
            <p className="text-xl leading-relaxed sm:text-2xl">{t(leadKey)}</p>
            {noteKey === undefined ? null : (
              <p className="text-lg">{t(noteKey)}</p>
            )}
          </div>
          <Icon
            aria-hidden="true"
            strokeWidth={1.25}
            className="hidden size-40 shrink-0 md:block"
          />
        </div>
      </header>

      <div
        className={cn(
          PAGE,
          "grid gap-10 py-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-16 lg:py-16",
        )}
      >
        <nav
          aria-labelledby="on-this-page"
          className="flex flex-col gap-2 self-start rounded-lg bg-muted p-5 lg:sticky lg:top-6"
        >
          <h2 id="on-this-page" className="text-lg font-bold">
            {t("guide.onThisPage")}
          </h2>
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-1">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="focus-ring flex min-h-11 items-center rounded-sm py-1 text-lg leading-snug underline-offset-4 hover:underline"
                >
                  {t(section.titleKey)}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-14">
          {sections.map(({ id, titleKey, docPath, content }) => (
            <section
              key={id}
              id={id}
              aria-labelledby={`${id}-title`}
              className="flex max-w-[65ch] scroll-mt-6 flex-col gap-5 text-lg leading-relaxed"
            >
              <h2
                id={`${id}-title`}
                className="font-display text-3xl font-semibold leading-tight"
              >
                {t(titleKey)}
              </h2>
              {content}
              {docPath === undefined ? null : (
                <GuideDocLink docPath={docPath} />
              )}
            </section>
          ))}
        </div>
      </div>
    </article>
  );
}
