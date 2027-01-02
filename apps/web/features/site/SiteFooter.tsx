"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ADMIN_ROUTES } from "@/features/admin/shell/admin-routes";
import { SignInLink } from "./SignInLink";
import { useSiteSession } from "./SiteSession";
import { CREATOR_URL, REPO_URL, SITE_ROUTES } from "./site-routes";
import { useSiteTranslation } from "./use-site-translation";

/** lucide-react deprecated its brand icons, so the GitHub mark is inlined. */
function GitHubMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-6"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function FooterIconLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  const { t } = useSiteTranslation();

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      className="focus-ring flex size-12 items-center justify-center rounded-full border border-border bg-card text-card-foreground shadow-sm transition-transform hover:border-primary hover:bg-primary hover:text-primary-foreground motion-safe:hover:-translate-y-0.5"
    >
      {children}
      <span className="sr-only">
        {label} {t("external.newTab")}
      </span>
    </a>
  );
}

const LINK =
  "focus-ring inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:underline";

const PAGES = [
  { href: SITE_ROUTES.parentGuide, labelKey: "footer.parents" },
  { href: SITE_ROUTES.adminGuide, labelKey: "footer.admins" },
  { href: SITE_ROUTES.engineeringGuide, labelKey: "footer.engineering" },
  { href: SITE_ROUTES.privacy, labelKey: "footer.privacy" },
] as const;

export function SiteFooter() {
  const { t } = useSiteTranslation();
  const { admin } = useSiteSession();

  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 text-lg sm:px-8">
      <nav aria-label={t("footer.label")}>
        <ul className="flex flex-wrap gap-x-8 gap-y-1">
          {PAGES.map(({ href, labelKey }) => (
            <li key={href}>
              <Link href={href} className={LINK}>
                {t(labelKey)}
              </Link>
            </li>
          ))}
          <li className="sm:ml-auto">
            {admin === "signedIn" ? (
              <Link href={ADMIN_ROUTES.analytics} className={LINK}>
                {t("footer.adminDashboard")}
              </Link>
            ) : (
              <SignInLink href={ADMIN_ROUTES.login} className={LINK}>
                {t("footer.adminSignIn")}
              </SignInLink>
            )}
          </li>
        </ul>
      </nav>
      <div className="flex flex-col gap-4 border-foreground/15 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[52ch] text-muted-foreground">
          {t("footer.about")}
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <FooterIconLink href={CREATOR_URL} label={t("footer.madeBy")}>
            <span
              aria-hidden="true"
              className="font-display text-base font-bold tracking-wide"
            >
              SR
            </span>
          </FooterIconLink>
          <FooterIconLink href={REPO_URL} label={t("footer.source")}>
            <GitHubMark />
          </FooterIconLink>
        </div>
      </div>
    </footer>
  );
}
