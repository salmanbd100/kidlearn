"use client";

import { ChevronDown } from "lucide-react";
import { useSiteTranslation } from "../use-site-translation";

const QUESTIONS = [
  "cost",
  "classes",
  "phone",
  "offline",
  "official",
  "ai",
] as const;

/** Native disclosures: they work before hydration, and find-in-page opens them. */
export function HomeQuestions() {
  const { t } = useSiteTranslation();

  return (
    <ul className="flex flex-col">
      {QUESTIONS.map((key) => (
        <li key={key} className="border-foreground/15 border-b">
          <details className="group">
            <summary className="focus-ring flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-3 text-xl font-bold [&::-webkit-details-marker]:hidden">
              {t(`home.questions.${key}.term`)}
              <ChevronDown
                aria-hidden="true"
                className="size-6 shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="max-w-[60ch] pb-5 text-lg leading-relaxed">
              {t(`home.questions.${key}.detail`)}
            </p>
          </details>
        </li>
      ))}
    </ul>
  );
}
