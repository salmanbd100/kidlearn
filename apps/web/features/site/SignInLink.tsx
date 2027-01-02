"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { SITE_ROUTES } from "./site-routes";

/**
 * A link to a sign-in dialog, which opens over the homepage. From the homepage it keeps the scroll and replaces, so
 * Back after closing the dialog leaves the page; from anywhere else it is a normal visit.
 */
export function SignInLink(props: ComponentProps<typeof Link>) {
  const isHome = usePathname() === SITE_ROUTES.home;
  return <Link {...props} replace={isHome} scroll={!isHome} />;
}
