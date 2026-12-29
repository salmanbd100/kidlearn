# M06 — Server: Expo Auth Support & Sign in with Apple

> **Estimated effort:** 3–4 hours
> **Depends on:** M04
> **Requirement IDs:** FR-AUTH-02, FR-AUTH-06, FR-AUTH-07, App Store Review Guideline 4.8, NFR-SAFE-02
> **Status tracking:** update `M00-progress-tracker.md` when starting/finishing

## Goal

Make `apps/server` able to authenticate a native client without forking the session model or weakening
anything the web relies on: register better-auth's `expo` plugin, trust the `kidlearn://` scheme, and add
Sign in with Apple — which App Store Review Guideline 4.8 makes mandatory because Google is otherwise the only
parent sign-in. This is the **only** file in the mobile plan that changes `apps/server`.

What this file deliberately does **not** do: add a `?client=` parameter or a callback whitelist to
`GET /api/auth/google`, enable account linking, or touch admin sign-in. The reasons are below.

## Context & Current State

- `apps/server/src/config/auth.ts` is the single better-auth instance (`better-auth` `^1.7.22`). Today:
  `prismaAdapter`, `baseURL: env.BETTER_AUTH_URL`, `trustedOrigins: [env.WEB_ORIGIN]`, `socialProviders: { google }`,
  **no `plugins` array**, and `emailAndPassword: { enabled: true, disableSignUp: true }` with a 12-character minimum —
  the admin CMS credential surface only.
  - A `hooks.before` middleware forces `revokeOtherSessions: true` on `/change-password`, and a
    `databaseHooks.account.update.after` hook revokes the admin's MCP access tokens when a `credential` password changes.
    Both are admin-only and untouched here.
  - `account.encryptOAuthTokens: true` — provider tokens are encrypted at rest with `BETTER_AUTH_SECRET`. It applies to
    every social provider, so Apple's tokens are covered with no extra option.
  - Web file 41 Phase C (MCP OAuth, not built) plans to add `mcp()`, `cimd()` and `jwt()` to this instance's `plugins`
    (`document/implementation/41-mcp-content-authoring.md` Requirement 5), leaving `trustedOrigins` alone. Whichever of
    41 Phase C and this file lands second **appends** to `plugins` rather than replacing it.
  - Parent sessions: 30 days, sliding (`updateAge` one day). **Admin sessions** are capped at 12 hours from creation
    by `databaseHooks.session.create/update` (`ADMIN_SESSION_MAX_AGE_MS`), applied to users with a `credential` account.
  - `account.accountLinking.enabled: false` — **deliberately**, so a Google sign-in on the seeded admin's address cannot
    inherit the admin user (commit `f8a8bdf`). This file keeps it off.
  - `session.additionalFields.activeChildProfileId` is `input: false`; only `POST /api/children/:id/activate` writes it.
  - `advanced.defaultCookieAttributes`: `httpOnly`, `sameSite: "lax"`, `secure` in production.
- `apps/server/src/modules/auth/auth.routes.ts` mounts before `express.json()` and before better-auth's wildcard
  handler (order is load-bearing). Its `GET /api/auth/google` is a **web convenience** — a GET wrapper so `ParentSignInOptions`
  (shared by the homepage `?signin=parent` dialog and the Student Portal's `ParentSignInGate`) can be a plain anchor — and hardcodes `callbackURL: WEB_ORIGIN + PARENT_POST_LOGIN_PATH`.
  `GET /api/auth/me` (`requireParent`) returns `{ parent, activeChildProfileId }` (`AuthMeResponseSchema`,
  `packages/types/src/api/auth.ts`) and lazily provisions the `Parent` row.
- `requireParent` (`apps/server/src/modules/parent/require-parent.middleware.ts`) calls `findOrCreateParentForUser`
  (`parent.service.ts`), which — only when no `Parent` row exists yet — refuses an admin user (`403` "Admin accounts
  cannot access the parent dashboard") and any user without a `google` account (`403` "This account did not sign in with
  Google…"). **Adding Apple makes the Google-only check wrong** — it must accept a `google` or `apple` account.
  The schema is Google-shaped too: `Parent.googleId` is `String @unique` and **required**
  (`packages/db/prisma/schema.prisma`), filled from the Google `account.accountId`, and a unique clash answers
  `409` "Another parent account already uses this Google identity". An Apple-only user has no value for it, so
  requirement 5 needs a migration, not only a service change.
- `requireAdmin` (`apps/server/src/shared/middleware/require-admin.ts`) refuses any user holding a non-`credential`
  account, so an Apple account can no more reach the CMS than a Google one.
- `apps/server/src/shared/middleware/security.ts` — `rejectCrossOriginWrites([WEB_ORIGIN, BETTER_AUTH_URL])` exempts
  `/api/auth/*` (better-auth's own `trustedOrigins` check governs it) and passes requests with **no** `Origin`, which is
  what React Native's `fetch` sends. CORS allows exactly `WEB_ORIGIN`; native requests are not browser CORS requests,
  so it needs no change — do not widen it.
- **How native sign-in actually works** (better-auth Expo integration): the app's `expoClient` calls
  `POST /api/auth/sign-in/social` directly with a relative `callbackURL` (e.g. `/parent`), which the client turns into
  `kidlearn://parent`. The server `expo()` plugin (1) copies the `expo-origin` header into `origin` — only when the request
  carries no `origin` of its own — so the scheme passes `trustedOrigins`, (2) injects the session cookie into the
  custom-scheme redirect after `/callback/*`, and (3) adds `GET /api/auth/expo-authorization-proxy`, which since
  `@better-auth/expo` 1.7.16 redirects only to a configured provider's authorisation origin. In `NODE_ENV=development`
  it also trusts `exp://` automatically.
- **Apple and `trustedOrigins`.** better-auth's Apple guide says to add `https://appleid.apple.com` to
  `trustedOrigins` for Sign in with Apple flows (Apple's web flow returns to `/api/auth/callback/apple` by a
  `form_post`). The browser path (Android, M07 requirement 4) is the one that needs it; the iOS native `idToken`
  path does not redirect. `rejectCrossOriginWrites`
  already exempts `/api/auth/*`, so only better-auth's own list is affected.
  So the native client never uses the GET wrapper, and the server never has to choose a callback per client.
- `apps/server/src/openapi/paths/auth.ts` registers the auth surface; `src/openapi/coverage.test.ts` fails on any
  unregistered route walked from the live routers (`standards/backend.md §7`).
- **Why Apple sign-in is in scope:** guideline 4.8 requires an Apple option wherever a third-party login is the only one.
  KidLearn is a consumer app, so no exemption applies; finding this at review costs a full submission cycle.

## Detailed Requirements

1. **Expo plugin.** `config/auth.ts` gains `plugins: [expo()]` from `@better-auth/expo`, and `trustedOrigins`
   becomes `[env.WEB_ORIGIN, env.MOBILE_APP_SCHEME]`. `MOBILE_APP_SCHEME` lives in `config/env.ts` with the default
   `kidlearn://`, so a rename is one edit and the value appears in the env matrix.
2. **The web wrapper is untouched.** `GET /api/auth/google` keeps its hardcoded web callback and reads no query
   parameters. A regression test asserts that a caller-supplied `callbackURL` or `client` query parameter is ignored —
   the wrapper must never become an open redirect for a freshly minted session.
3. **Apple provider.** `socialProviders.apple` with `clientId` (the Services ID), `clientSecret` (the generated JWT)
   and `appBundleIdentifier` (`net.kidlearn.app`) so iOS native `idToken` sign-in verifies. The Apple values are
   optional in development and required in production — the provider is registered only when they are present, and
   the server refuses to boot in production without them. No web Apple button is added in this file.
4. **Account linking stays off.** Write the consequence in a comment in `config/auth.ts` next to the existing linking
   comment: a parent who signed in with Google and later chooses Apple with the **same** email is refused with
   better-auth's `account_not_linked` error (M07 turns it into "use the provider you signed up with"); an Apple
   "Hide My Email" relay address is a different email and yields a separate parent. Guarded linking is an open question
   in `mobile-app-plan.md` §17, not this file.
5. **`findOrCreateParentForUser` recognises Apple.** The provisioning check accepts a user with a `google` **or** `apple` account and
   still refuses an admin user. `Parent.googleId` is required and unique today (Context), so the shape of the
   provider-identity column — nullable `googleId` beside an `appleId`, or one provider-neutral pair — is a decision to
   make before starting; it adds a `packages/db` migration to this file. Tests: an Apple-only user is provisioned as a `Parent`; an admin user is still refused
   with the same 403; a `credential`-only user is refused.
6. **Admin stays web-only.** Nothing here makes password sign-in reachable from the app: the native client never calls
   `/api/admin-auth/sign-in/email`, and no mobile-specific admin route exists. The 12-hour admin cap and the revocation of other
   sessions and MCP access tokens on a password change are untouched.
7. **Cookies, consent and active child unchanged.** `httpOnly`/`sameSite: "lax"`/`secure` stay pinned; `requireConsent`,
   `requireActiveChild`, `loadOwnedChild` and `activeChildProfileId`'s `input: false` are untouched. Sign-out
   (`POST /api/auth/sign-out`) still revokes the session row, which ends the active child (FR-AUTH-07).
8. **OpenAPI in the same change.** Register `GET /api/auth/expo-authorization-proxy` and `/api/auth/callback/apple` in
   `src/openapi/paths/auth.ts`, and document `apple` as an accepted `provider` on `/api/auth/sign-in/social`.
   `pnpm --filter server test` must pass, including `coverage.test.ts` and `document.test.ts`.
9. **Tests** (`auth.routes.test.ts`, `require-parent.middleware.test.ts`, and a config assertion):
   - `GET /api/auth/google` still redirects with the web callback; `?callbackURL=https://evil.example` and
     `?client=mobile` are ignored (asserted on the outgoing callback).
   - `trustedOrigins` contains `WEB_ORIGIN` and `MOBILE_APP_SCHEME` and nothing else in production.
   - `account.accountLinking.enabled` is `false` (a regression guard on the admin-inheritance fix).
   - The provisioning cases in requirement 5 (`parent.service` / `require-parent.middleware.test.ts`).
   - A Supertest request with **no** `Origin` header to a state-changing parent route (e.g. `POST /api/children/:id/activate`)
     is not refused by `rejectCrossOriginWrites` — the guarantee every native write depends on.
10. **Provider setup, documented.** Add to `document/deployment/` beside the Google steps (`06-server.md` for
    production, `11-dev-environment.md` for dev): the Google OAuth clients need **no** new redirect URI for mobile (the
    callback still lands on `https://api.kidlearn.net/api/auth/callback/google`, or `api.dev.kidlearn.net` for dev);
    Apple needs a Services ID, a signing key, the return URLs `https://api.kidlearn.net/api/auth/callback/apple` and
    `https://api.dev.kidlearn.net/api/auth/callback/apple`, domain verification and the bundle ID `net.kidlearn.app`;
    and the new SSM parameters `/kidlearn/{prod,dev}/APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` and
    `APPLE_APP_BUNDLE_IDENTIFIER` in the `05-aws-storage-secrets-images.md` and `11-dev-environment.md` tables. Apple's
    client secret JWT expires (at most six months) — add its rotation to `document/runbook.md` next to §13
    "Google OAuth — the two clients".

## Technical Approach & Suggestions

**Files:**

```
apps/server/src/config/auth.ts                               # + expo() plugin, apple provider, trustedOrigins, linking comment
apps/server/src/config/env.ts                                # + MOBILE_APP_SCHEME, APPLE_* (production-required)
apps/server/src/modules/parent/parent.service.ts             # google OR apple account counts as a parent
packages/db/prisma/schema.prisma (+ migration)               # Parent.googleId is required today — see requirement 5
apps/server/src/modules/auth/auth.routes.test.ts             # wrapper-ignores-query regression
apps/server/src/openapi/paths/auth.ts                        # expo-authorization-proxy, callback/apple, provider enum
document/deployment/, document/runbook.md                    # provider checklist, Apple secret rotation
```

```ts
// apps/server/src/config/auth.ts (shape only — keep the existing options)
import { expo } from "@better-auth/expo";

const apple =
  env.APPLE_CLIENT_ID && env.APPLE_CLIENT_SECRET && env.APPLE_APP_BUNDLE_IDENTIFIER
    ? {
        clientId: env.APPLE_CLIENT_ID,
        clientSecret: env.APPLE_CLIENT_SECRET,
        appBundleIdentifier: env.APPLE_APP_BUNDLE_IDENTIFIER,
      }
    : undefined;

export const auth = betterAuth({
  // …unchanged…
  plugins: [expo()],
  trustedOrigins: [env.WEB_ORIGIN, env.MOBILE_APP_SCHEME],
  socialProviders: {
    google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    // App Store Review Guideline 4.8: Google is otherwise the only parent sign-in.
    ...(apple && { apple }),
  },
  account: {
    // Off so a social sign-in on the admin's address cannot inherit the admin user. With Apple added,
    // the same email arriving through a second provider is refused (account_not_linked), and a
    // Hide-My-Email relay address becomes a separate parent.
    accountLinking: { enabled: false },
  },
});
```

`env.ts`: the Apple trio is optional in the base schema; the existing production `superRefine` (the one that refuses
localhost origins) gains a check that names any missing Apple variable, so production fails at boot rather than at
the first Apple sign-in.

`authRouter` is mounted before `express.json()` and nothing here reads a body, so mount order does not change. The
plugin's routes live inside better-auth's wildcard handler, after `authRouter`.

## Step-by-Step Plan

1. Install `@better-auth/expo` in `apps/server` at the version matching `better-auth`; add `MOBILE_APP_SCHEME` and
   the Apple trio to `config/env.ts`, plus `.env.example`. (~25 min)
2. Failing tests first: wrapper ignores `callbackURL`/`client`, `trustedOrigins` contents, linking off, the no-`Origin`
   write, and the three provisioning cases. (~40 min)
3. Add `plugins: [expo()]` and the scheme; run the full server suite to prove the plugin changes no existing response. (~20 min)
4. Add the Apple provider and the provisioning change; green the tests. (~35 min)
5. Register the new paths in `src/openapi/paths/auth.ts`; run `pnpm --filter server test` until `coverage.test.ts` and
   `document.test.ts` pass. (~30 min)
6. Manual check against the dev server: sign in on the web homepage dialog end to end (unchanged), then
   `curl -i -X POST http://localhost:4000/api/auth/sign-in/social -H 'content-type: application/json' -H 'expo-origin: kidlearn://' -d '{"provider":"google","callbackURL":"/parent"}'`
   and confirm a Google authorisation URL comes back rather than an untrusted-origin error. (~15 min)
7. Provider checklist and the Apple secret rotation note in the deployment docs. (~15 min)
8. `pnpm verify` (every CI gate, including `test:db` against the local Postgres on 5433); open the PR against `dev`; `gates` green (`gh pr checks`); update the tracker. (~15 min)

## Acceptance Criteria

- [ ] The web sign-in flow is unchanged end to end, verified in a browser, not only in tests.
- [ ] `GET /api/auth/google` ignores every query parameter — asserted in a test.
- [ ] `POST /api/auth/sign-in/social` accepts `expo-origin: kidlearn://` and rejects an unlisted scheme.
- [ ] `trustedOrigins` is exactly `WEB_ORIGIN` + `MOBILE_APP_SCHEME` in production; CORS still allows one browser origin.
- [ ] `accountLinking.enabled` is `false`, with the Apple consequence written beside it.
- [ ] `findOrCreateParentForUser` provisions an Apple-only user as a parent and still refuses an admin user.
- [ ] A state-changing parent request with no `Origin` header passes `rejectCrossOriginWrites`.
- [ ] Session cookie attributes, the admin 12-hour cap and `activeChildProfileId`'s `input: false` are unchanged.
- [ ] Every new route is in the OpenAPI document; `pnpm --filter server test` passes.
- [ ] The server boots in development without Apple credentials and refuses to boot in production without them.
- [ ] `pnpm lint` and `pnpm typecheck` pass, and `gates` is green on the PR.

## Out of Scope

- Any mobile code — M07 consumes this.
- A web "Sign in with Apple" button. Guideline 4.8 is about the iOS app; adding it to web is a separate product decision.
- Account linking across providers — open question (§17 of the plan), because it reopens the admin-inheritance hole.
- Apple credential *creation* — needs the paid Apple account; done during web 38 · provisioning / M31.
- Widening CORS, a bearer/JWT session, or any mobile-only API surface. There is one API and one session model.
