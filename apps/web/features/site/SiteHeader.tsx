"use client";

import { Button } from "@kidlearn/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PARENT_ROUTES } from "@/features/parent/parent-redirect";
import { STUDENT_ROUTES } from "@/features/student/student-routes";
import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import { Logo } from "@/shared/components/Logo";
import { openLessonsHref } from "./open-lesson-links";
import { SignInLink } from "./SignInLink";
import { useSiteSession } from "./SiteSession";
import { SITE_ROUTES } from "./site-routes";
import { useSiteTranslation } from "./use-site-translation";

const LINKS = [
  { href: openLessonsHref(), labelKey: "nav.try" },
  { href: SITE_ROUTES.parentGuide, labelKey: "nav.parents" },
] as const;

export function SiteHeader() {
  const { t } = useSiteTranslation();
  const pathname = usePathname();
  const { parent } = useSiteSession();

  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 sm:gap-x-4 sm:px-8 sm:py-5">
      <Link
        href={SITE_ROUTES.home}
        className="focus-ring mr-auto inline-flex min-h-11 items-center rounded-sm"
      >
        <Logo className="h-7 sm:h-9" />
      </Link>
      <nav
        aria-label={t("nav.label")}
        className="order-last w-full md:order-none md:mr-2 md:w-auto"
      >
        <ul className="flex flex-wrap gap-x-6">
          {LINKS.map(({ href, labelKey }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className="focus-ring inline-flex min-h-11 items-center rounded-sm text-lg font-semibold underline-offset-8 hover:underline aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-4"
              >
                {t(labelKey)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <LanguageSwitch size="default" />
      <Button asChild className="px-4 sm:px-6">
        {parent === "signedIn" ? (
          <Link href={STUDENT_ROUTES.selectProfile} aria-label={t("nav.open")}>
            <span className="sm:hidden">{t("nav.openShort")}</span>
            <span className="max-sm:hidden">{t("nav.open")}</span>
          </Link>
        ) : (
          <SignInLink href={PARENT_ROUTES.login}>{t("nav.signIn")}</SignInLink>
        )}
      </Button>
    </header>
  );
}
