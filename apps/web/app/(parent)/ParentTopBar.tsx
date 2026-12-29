"use client";

import { PARENT_NAMESPACE } from "@kidlearn/i18n";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ThemeScope,
} from "@kidlearn/ui";
import { cva } from "class-variance-authority";
import { ChevronDown, Gamepad2, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParentSession } from "@/app/(parent)/context/parent-session";
import { updateChild } from "@/features/parent/parent-api";
import {
  isOnboardingPath,
  PARENT_ROUTES,
} from "@/features/parent/parent-redirect";
import { SITE_ROUTES } from "@/features/site/site-routes";
import { STUDENT_ROUTES } from "@/features/student/student-routes";
import { signOut } from "@/shared/api/api-client";
import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import { Logo } from "@/shared/components/Logo";
import { ParentAvatar } from "@/shared/components/ParentAvatar";
import type { Locale } from "@/shared/lib/locale";

const NAV_ITEMS = [
  { href: PARENT_ROUTES.dashboard, labelKey: "nav.dashboard" },
  { href: PARENT_ROUTES.children, labelKey: "nav.children" },
] as const;

const navLinkVariants = cva(
  "inline-flex h-11 shrink-0 items-center rounded-(--radius) px-3 font-medium text-sm transition-colors touch-manipulation focus-ring",
  {
    variants: {
      isActive: {
        true: "bg-primary/10 text-primary",
        false: "text-muted-foreground hover:text-foreground",
      },
    },
    defaultVariants: { isActive: false },
  },
);

export function ParentTopBar() {
  const { t } = useTranslation(PARENT_NAMESPACE);
  const pathname = usePathname();
  const router = useRouter();
  const { status, parent, children, refresh } = useParentSession();
  const [hasSignOutFailed, setHasSignOutFailed] = useState(false);
  const [hasLanguageFailed, setHasLanguageFailed] = useState(false);
  const languageSaves = useRef<Promise<void>>(Promise.resolve());

  // Onboarding stays bare: nothing to navigate to, and sign-out mid-consent is a dead end.
  if (
    status !== "ready" ||
    parent === undefined ||
    isOnboardingPath(pathname)
  ) {
    return null;
  }

  const handleSignOut = async () => {
    setHasSignOutFailed(false);

    // A failure leaves the cookie live; navigating anyway would bounce off `resolveParentRedirect`
    // back to the dashboard and the parent would think they had signed out.
    if (!(await signOut())) {
      setHasSignOutFailed(true);
      return;
    }

    // No `refresh()` first: clearing the session here would let `ParentGuard` race this navigation to
    // the sign-in dialog. Leaving the group unmounts the provider, so nothing keeps the stale parent.
    router.replace(SITE_ROUTES.home);
  };

  const saveChildrenLanguage = async (preferredLanguage: Locale) => {
    const results = await Promise.all(
      (children ?? []).map((child) =>
        updateChild(child.id, { preferredLanguage }),
      ),
    );
    setHasLanguageFailed(results.some((result) => !result.ok));
    await refresh();
  };

  // The child's screens follow the profile, not this device's cookie, so the switch has to reach the profiles.
  // Queued: two quick switches sent side by side could be stored in the wrong order.
  const handleLanguageSwitch = (locale: Locale) => {
    languageSaves.current = languageSaves.current.then(() =>
      saveChildrenLanguage(locale),
    );
  };

  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 border-border border-b pb-3">
      <Link
        href={SITE_ROUTES.home}
        className="focus-ring inline-flex min-h-11 items-center rounded-sm"
      >
        <Logo className="h-7" />
      </Link>

      {/* A full-width last row until `lg`: the bar's controls leave no room for it on a tablet held upright. */}
      <nav
        aria-label={t("nav.label")}
        className="-mx-1 order-2 flex w-full gap-1 overflow-x-auto px-1 lg:order-0 lg:mx-0 lg:w-auto lg:overflow-visible lg:px-0"
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
            className={navLinkVariants({ isActive: pathname === item.href })}
          >
            {t(item.labelKey)}
          </Link>
        ))}
      </nav>

      {hasSignOutFailed ? (
        <p role="alert" className="order-last w-full text-destructive text-sm">
          {t("nav.signOutFailed")}
        </p>
      ) : null}

      {hasLanguageFailed ? (
        <p role="alert" className="order-last w-full text-destructive text-sm">
          {t("nav.languageFailed")}
        </p>
      ) : null}

      {/* On the bar, not in the account menu: two taps deep behind an avatar, nobody found it. The kid theme
          sets it apart from the parent controls, and on a phone it takes a row of its own to keep its label. */}
      <ThemeScope
        theme="kid"
        className="order-1 mb-1 w-full sm:order-0 sm:mb-0 sm:ml-auto sm:w-auto"
      >
        <Button asChild variant="accent" size="kid" className="w-full">
          <Link href={STUDENT_ROUTES.selectProfile}>
            <Gamepad2 aria-hidden="true" />
            {t("nav.backToKidMode")}
          </Link>
        </Button>
      </ThemeScope>

      <div className="ml-auto flex items-center gap-2 sm:ml-0">
        <LanguageSwitch size="default" onSwitch={handleLanguageSwitch} />

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("nav.menuLabel")}
            className="inline-flex h-11 items-center gap-1 rounded-pill pr-2 pl-1 text-muted-foreground transition-colors touch-manipulation hover:text-foreground focus-ring"
          >
            <ParentAvatar parent={parent} size="sm" />
            <ChevronDown aria-hidden="true" className="size-4" />
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuLabel>
              <span className="truncate font-medium text-foreground text-sm">
                {parent.name ?? t("nav.fallbackName")}
              </span>
              <span className="truncate text-muted-foreground text-xs">
                {parent.email}
              </span>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            <DropdownMenuItem asChild>
              <Link href={PARENT_ROUTES.settings}>
                <Settings aria-hidden="true" />
                {t("nav.settings")}
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem
              onSelect={() => {
                void handleSignOut();
              }}
            >
              <LogOut aria-hidden="true" />
              {t("nav.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
