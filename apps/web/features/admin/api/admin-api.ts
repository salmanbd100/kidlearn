import type {
  AdminIdentity,
  AdminParentPage,
  ClassProgressReport,
  PlatformOverview,
} from "@kidlearn/types";
import { listQuery } from "@/features/admin/shell/admin-url";
import {
  type ApiFetchInit,
  type ApiResult,
  type AuthBasePath,
  apiBaseUrl,
  apiFetch,
  signOut,
} from "@/shared/api/api-client";

/** The admin's own better-auth, apart from the parent's: see `apps/server/src/config/auth.ts`. */
const ADMIN_AUTH_PATH = "/api/admin-auth" satisfies AuthBasePath;

/** Who am I. A parent signed in to the same browser does not count: theirs is another cookie, so this is a `401`. */
export function fetchAdminMe(
  init: ApiFetchInit = {},
): Promise<ApiResult<AdminIdentity>> {
  return apiFetch<AdminIdentity>("/api/admin/me", init);
}

export function fetchPlatformOverview(
  options: { onColdStart?: () => void } = {},
): Promise<ApiResult<PlatformOverview>> {
  return apiFetch<PlatformOverview>("/api/admin/analytics/overview", {
    onColdStart: options.onColdStart,
  });
}

export function fetchClassProgress(): Promise<ApiResult<ClassProgressReport>> {
  return apiFetch<ClassProgressReport>("/api/admin/analytics/progress");
}

/** One page of parents; `before` is the previous page's `nextCursor`. */
export function fetchParents(
  options: { q?: string; before?: string } = {},
): Promise<ApiResult<AdminParentPage>> {
  return apiFetch<AdminParentPage>(`/api/admin/parents${listQuery(options)}`);
}

export async function adminSignIn(
  email: string,
  password: string,
): Promise<{ ok: boolean }> {
  try {
    const response = await fetch(
      `${apiBaseUrl()}${ADMIN_AUTH_PATH}/sign-in/email`,
      {
        method: "POST",
        // better-auth sets the session cookie on the API origin, as in the parent flow.
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email, password }),
      },
    );
    return { ok: response.ok };
  } catch {
    // Never reached the server; the caller shows the same line either way.
    return { ok: false };
  }
}

export function adminSignOut(): Promise<boolean> {
  return signOut(ADMIN_AUTH_PATH);
}
