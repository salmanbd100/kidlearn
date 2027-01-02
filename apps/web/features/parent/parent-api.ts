import type {
  AuthMeResponse,
  AvatarCharacterResponse,
  CharacterUnlockResponse,
  ChildProfileCreate,
  ChildProfileResponse,
  ChildProfileUpdate,
  DeletionRequestResponse,
} from "@kidlearn/types";
import { CONSENT_VERSION } from "@kidlearn/types";
import {
  type ApiFetchInit,
  type ApiResult,
  apiBaseUrl,
  apiFetch,
} from "@/shared/api/api-client";
import { readCampaign } from "@/shared/lib/campaign";

/** Who am I. Also what provisions the `Parent` row on a brand-new account. */
export function fetchAuthMe(
  init: ApiFetchInit = {},
): Promise<ApiResult<AuthMeResponse>> {
  return apiFetch<AuthMeResponse>("/api/auth/me", init);
}

/** Where the browser goes to start the Google round-trip, with the campaign the visitor came from, if any. */
export function googleSignInUrl(): string {
  const campaign = readCampaign();
  return `${apiBaseUrl()}/api/auth/google${campaign ? `?${campaign}` : ""}`;
}

/** Records COPPA consent. */
export function submitConsent(): Promise<ApiResult<unknown>> {
  return apiFetch("/api/parent/consent", {
    method: "POST",
    body: JSON.stringify({ accepted: true, version: CONSENT_VERSION }),
    // Re-posting the current version refreshes the timestamp and nothing else —
    // `recordParentConsent` is explicitly idempotent.
    isIdempotent: true,
  });
}

/** Step one of account deletion: a single-use token, valid for 15 minutes. */
export function requestAccountDeletion(): Promise<
  ApiResult<DeletionRequestResponse>
> {
  return apiFetch<DeletionRequestResponse>(
    "/api/parent/account/delete-request",
    // A repeat only replaces the previous token.
    { method: "POST", isIdempotent: true },
  );
}

/** Longer than the server's own 120 s ceiling on the erasure transaction. */
const ERASURE_TIMEOUT_MS = 130_000;

/** Step two, irreversible: erases the parent, every child and the sign-in. */
export function confirmAccountDeletion(
  confirmationToken: string,
): Promise<ApiResult<{ deleted: true }>> {
  return apiFetch("/api/parent/account", {
    method: "DELETE",
    body: JSON.stringify({ confirmationToken }),
    // `DELETE` retries by default, but the session goes with the account: a resend after a lost answer would be a 401.
    retries: 0,
    timeoutMs: ERASURE_TIMEOUT_MS,
  });
}

/** The starter avatars a profile may wear. Ids are `Character` row ids. */
export function listAvatars(): Promise<ApiResult<AvatarCharacterResponse[]>> {
  return apiFetch<AvatarCharacterResponse[]>("/api/characters");
}

/** The avatars for one existing child, locked ones included. */
export function listChildCharacters(
  childId: string,
): Promise<ApiResult<{ characters: CharacterUnlockResponse[] }>> {
  return apiFetch(`/api/children/${childId}/characters`);
}

export function listChildren(
  options: { onColdStart?: () => void } = {},
): Promise<ApiResult<ChildProfileResponse[]>> {
  return apiFetch<ChildProfileResponse[]>("/api/children", {
    onColdStart: options.onColdStart,
  });
}

export function createChild(
  values: ChildProfileCreate,
): Promise<ApiResult<ChildProfileResponse>> {
  return apiFetch<ChildProfileResponse>("/api/children", {
    method: "POST",
    body: JSON.stringify(values),
  });
}

export function updateChild(
  id: string,
  values: ChildProfileUpdate,
): Promise<ApiResult<ChildProfileResponse>> {
  return apiFetch<ChildProfileResponse>(`/api/children/${id}`, {
    method: "PATCH",
    body: JSON.stringify(values),
  });
}

export function deleteChild(id: string): Promise<ApiResult<{ deleted: true }>> {
  return apiFetch(`/api/children/${id}`, { method: "DELETE" });
}

/** Points the session at a child, which is what makes `/api/content/*` answer. */
export function activateChild(
  id: string,
): Promise<ApiResult<{ activeChildProfileId: string }>> {
  // Points the session at a child — writing the same id twice is the same
  // outcome, so a dropped response is safe to retry.
  return apiFetch(`/api/children/${id}/activate`, {
    method: "POST",
    isIdempotent: true,
  });
}
