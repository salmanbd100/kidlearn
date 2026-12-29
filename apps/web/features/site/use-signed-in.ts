"use client";

import { useEffect, useState } from "react";
import { fetchAdminMe } from "@/features/admin/api/admin-api";
import { fetchAuthMe } from "@/features/parent/parent-api";
import type { ApiResult } from "@/shared/api/api-client";

/** `unknown` until the probe settles, and for good if the API cannot be reached. */
export type SignInState = "unknown" | "signedOut" | "signedIn";

export type SignedIn = { parent: SignInState; admin: SignInState };

// One quick try: `unknown` already renders the signed-out actions, so retrying a cold API for a minute
// would only keep a signed-in visitor looking at "Sign in" for that minute.
const PROBE = { retries: 0, timeoutMs: 5000 } as const;

// A `403` is a session that side refuses, which for this page is no session at all.
function toState(result: ApiResult<unknown>): SignInState {
  if (result.ok) return "signedIn";
  const { status } = result.error;
  return status === 401 || status === 403 ? "signedOut" : "unknown";
}

/**
 * Whether a parent and an admin are signed in to this browser. Asked separately because each has its own
 * `httpOnly` cookie, so either, both or neither may be; each settles by itself rather than waiting on the other.
 */
export function useSignedIn(): SignedIn {
  const [parent, setParent] = useState<SignInState>("unknown");
  const [admin, setAdmin] = useState<SignInState>("unknown");

  useEffect(() => {
    let isCurrent = true;

    void fetchAuthMe(PROBE).then((result) => {
      if (isCurrent) setParent(toState(result));
    });
    void fetchAdminMe(PROBE).then((result) => {
      if (isCurrent) setAdmin(toState(result));
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  return { parent, admin };
}
