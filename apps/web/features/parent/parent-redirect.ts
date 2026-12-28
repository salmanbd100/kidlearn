import type { ParentSummaryResponse } from "@kidlearn/types";

// Where a parent belongs, given who they are and where they asked to go.

/** `?signin=parent` on the homepage opens the sign-in dialog. */
export const PARENT_SIGN_IN_PARAM = {
  name: "signin",
  value: "parent",
} as const;

export const PARENT_ROUTES = {
  login: `/?${PARENT_SIGN_IN_PARAM.name}=${PARENT_SIGN_IN_PARAM.value}`,
  consent: "/parent/onboarding/consent",
  firstChild: "/parent/onboarding/child",
  /** The progress dashboard, and where the Google callback lands. */
  dashboard: "/parent",
  /** The weekly report card and its history. */
  reports: "/parent/reports",
  children: "/parent/children",
  /** Account deletion (FR-AUTH-05). */
  settings: "/parent/settings",
} as const;

/** What the layout knows about the visitor. `undefined` parent = signed out. */
export type ParentSessionState = {
  parent: ParentSummaryResponse | undefined;
  childCount: number | undefined;
};

/** The first-run steps, which stop being destinations once onboarding is finished. */
const ONBOARDING_PATHS: readonly string[] = [
  PARENT_ROUTES.consent,
  PARENT_ROUTES.firstChild,
];

export function isOnboardingPath(pathname: string): boolean {
  return ONBOARDING_PATHS.includes(pathname);
}

export function resolveParentRedirect(
  session: ParentSessionState,
  pathname: string,
): string | undefined {
  const { parent, childCount } = session;

  if (!parent) return PARENT_ROUTES.login;

  // Before the onboarding checks: a parent who declines new terms, or has deleted every child, must still be able to delete the account.
  if (pathname === PARENT_ROUTES.settings) return undefined;

  // Not `consentGivenAt`: consent to an older text is set there too, and the API refuses child-data writes until it is renewed.
  if (!parent.hasCurrentConsent) {
    return pathname === PARENT_ROUTES.consent
      ? undefined
      : PARENT_ROUTES.consent;
  }

  if (childCount === undefined) return undefined;

  if (childCount === 0) {
    return pathname === PARENT_ROUTES.firstChild
      ? undefined
      : PARENT_ROUTES.firstChild;
  }

  // Fully onboarded. The finished steps are no longer destinations.
  return isOnboardingPath(pathname) ? PARENT_ROUTES.dashboard : undefined;
}
