import {
  ADMIN_SECURITY,
  errorResponse,
  INTERNAL_RESPONSE,
  jsonResponse,
  UNAUTHORIZED_RESPONSE,
} from "../components.js";
import { AUTH_ME_EXAMPLE } from "../examples.js";
import type { RouteDoc } from "../route-doc.js";

export const AUTH_ROUTES: RouteDoc[] = [
  {
    method: "get",
    path: "/api/auth/google",
    operation: {
      operationId: "startGoogleSignIn",
      tags: ["Auth"],
      summary: "Start Google sign-in",
      description: [
        "Redirects to Google's consent screen (FR-AUTH-02).",
        "",
        "This exists as a `GET` because better-auth's own `/api/auth/sign-in/social` is `POST`-only, so a browser cannot begin the flow by following a link. The sign-in button is therefore a plain anchor to this URL, and the flow is testable by hand.",
        "",
        "The response also sets better-auth's OAuth `state` cookie, which the callback verifies — a client that drops it will fail every sign-in on the state check. The post-login destination is server configuration (`PARENT_POST_LOGIN_PATH`), not something the caller passes in.",
        "",
        "`utm_source` and `utm_campaign` say which link brought the visitor. They are saved only if this sign-in creates the account (FR-AUTH-08), and only when each is at most 64 letters, digits, dots, hyphens or underscores. Any other value is ignored, never refused, so a badly written link cannot stop a parent signing in.",
        "",
        "**Send will not work from this page**: the client follows the redirect with `fetch`, which cannot hand the browser to Google. Open the URL in a tab instead — that is also how you get the session every other operation here needs.",
      ].join("\n"),
      security: [],
      parameters: [
        {
          name: "utm_source",
          in: "query",
          required: false,
          description: "Where the link was, such as `facebook`.",
          schema: { type: "string" },
        },
        {
          name: "utm_campaign",
          in: "query",
          required: false,
          description: "Which post it was in, such as `reel-pairing`.",
          schema: { type: "string" },
        },
      ],
      responses: {
        "302": {
          description:
            "Redirect to Google's authorization URL, with the OAuth `state` cookie attached.",
          headers: {
            Location: {
              description: "Google's authorization URL.",
              schema: { type: "string" },
            },
            "Set-Cookie": {
              description: "better-auth's OAuth `state` cookie.",
              schema: { type: "string" },
            },
          },
        },
        "500": INTERNAL_RESPONSE,
      },
    },
  },
  {
    method: "get",
    path: "/api/auth/me",
    operation: {
      operationId: "getCurrentParent",
      tags: ["Auth"],
      summary: "Who am I",
      description: [
        "Returns the signed-in parent and which child profile the session is acting as.",
        "",
        "Also the endpoint that **provisions** the `Parent` row on a brand-new parent's first request: kidlearn has no sign-up step, so the domain row is created lazily here. That is why this can answer `403` or `409` on a session that authenticated perfectly well.",
        "",
        "Returns no credential-shaped field — the `Parent` row's columns are opted into this response one at a time, so nothing can leak by accident.",
        "",
        "`name` and `avatarUrl` are the display name and photo Google supplied at sign-in, and are both `null` for an account that carries neither — every client rendering them needs a fallback.",
        "",
        "`hasCurrentConsent` is `false` until the parent accepts the **current** consent text, including after `CONSENT_VERSION` moves on while `consentGivenAt` still holds the older acceptance. Route the parent to consent while it is `false`: child-data writes answer `403 CONSENT_REQUIRED` until then.",
      ].join("\n"),
      responses: {
        "200": jsonResponse(
          "The parent and the active child profile id (`null` until a profile is activated).",
          "AuthMeResponse",
          AUTH_ME_EXAMPLE,
        ),
        "401": UNAUTHORIZED_RESPONSE,
        "403": errorResponse(
          "Authenticated, but not through Google — an admin's session token in the parent's cookie, for instance. Such a user is not a parent and is refused rather than provisioned a `Parent` row.",
          ["FORBIDDEN"],
        ),
        "409": errorResponse(
          "Another `Parent` row already claims this Google identity. Surfaced rather than silently reused, because reusing it would hand one identity's children to another.",
          ["CONFLICT"],
        ),
        "500": INTERNAL_RESPONSE,
      },
    },
  },
];

export const BETTER_AUTH_ROUTES: RouteDoc[] = [
  {
    method: "post",
    path: "/api/admin-auth/sign-in/email",
    operation: {
      operationId: "signInWithEmail",
      tags: ["Admin"],
      summary: "Admin sign-in (better-auth)",
      description: [
        "Owned by better-auth. The **only** password login in this API, and it exists for administrators (file 31, spec §4.3) — no parent surface offers a password field, and a Google-authenticated parent has no `credential` account for it to match.",
        "",
        "On success it sets the admin's own session cookie, leaving a parent signed in to the same browser as they were. What makes the session an *admin* session is not this call but the `AdminUser` row `requireAdmin` looks up; signing in here without one gets a `403` from every `/api/admin/*` path.",
        "",
        "`401` for both a wrong password and an unknown email, deliberately: distinguishing them would confirm which addresses are administrators.",
      ].join("\n"),
      security: [],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                email: { type: "string", format: "email" },
                password: { type: "string", minLength: 12 },
              },
              required: ["email", "password"],
            },
          },
        },
      },
      responses: {
        "200": {
          description: "The session cookie is set; the body carries the user.",
          content: { "application/json": { schema: { type: "object" } } },
        },
        "401": {
          description:
            "Wrong password, or no credential account for that email. The two are indistinguishable on purpose.",
          content: { "application/json": { schema: { type: "object" } } },
        },
      },
    },
  },
  {
    method: "post",
    path: "/api/admin-auth/sign-up/email",
    operation: {
      operationId: "signUpWithEmail",
      tags: ["Admin"],
      summary: "Password sign-up — disabled",
      description: [
        "Documented so it is on the record as **closed**, not because anything calls it. better-auth is configured with `emailAndPassword.disableSignUp`, so this answers `400 EMAIL_PASSWORD_SIGN_UP_DISABLED` for every request.",
        "",
        "That is what keeps the shared `user` table safe: nobody can mint an administrator identity over HTTP. Admins exist only because `pnpm --filter server seed:admin` created them, and re-running that seed is how a forgotten password is recovered — there is no self-service reset, so the login page offers neither a signup nor a forgot-password affordance. A signed-in admin can change their own password via better-auth's `POST /api/admin-auth/change-password`; doing so signs out every other session.",
      ].join("\n"),
      security: [],
      responses: {
        "400": {
          description:
            "Always. Password sign-up is disabled for every caller, administrator or not.",
          content: { "application/json": { schema: { type: "object" } } },
        },
      },
    },
  },
  {
    method: "post",
    path: "/api/admin-auth/sign-out",
    operation: {
      operationId: "adminSignOut",
      tags: ["Admin"],
      summary: "Admin sign-out (better-auth)",
      description:
        "Owned by better-auth. Revokes the admin's session and clears its cookie. A parent signed in to the same browser stays signed in.",
      security: ADMIN_SECURITY,
      responses: {
        "200": {
          description: "The session was revoked.",
          content: { "application/json": { schema: { type: "object" } } },
        },
      },
    },
  },
  {
    method: "post",
    path: "/api/auth/sign-in/social",
    operation: {
      operationId: "signInSocial",
      tags: ["Auth"],
      summary: "Start Google sign-in (better-auth, POST)",
      description:
        "Owned by better-auth, not by this codebase. Returns the authorization URL as JSON rather than redirecting. Prefer `GET /api/auth/google`, which wraps this and owns the post-login destination.",
      security: [],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                provider: { type: "string", enum: ["google"] },
                callbackURL: { type: "string" },
              },
              required: ["provider"],
            },
          },
        },
      },
      responses: {
        "200": {
          description: "The authorization URL to send the browser to.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  url: { type: "string" },
                  redirect: { type: "boolean" },
                },
              },
            },
          },
        },
      },
    },
  },
  {
    method: "get",
    path: "/api/auth/callback/google",
    operation: {
      operationId: "completeGoogleSignIn",
      tags: ["Auth"],
      summary: "Google OAuth callback (better-auth)",
      description:
        "Owned by better-auth. Google redirects here; better-auth verifies the `state` cookie, creates the `User`, `Account` and `Session` rows, sets the session cookie, and redirects to `callbackURL`. Not called by client code — this URL must match the Authorized redirect URI registered in the Google Cloud console exactly.",
      security: [],
      responses: {
        "302": {
          description:
            "Redirect to the post-login path, with the session cookie set.",
        },
      },
    },
  },
  {
    method: "get",
    path: "/api/auth/get-session",
    operation: {
      operationId: "getSession",
      tags: ["Auth"],
      summary: "Read the raw session (better-auth)",
      description:
        "Owned by better-auth. Returns better-auth's own user and session objects, including the custom `activeChildProfileId` field. It is `input: false` — the client cannot write it; only `POST /api/children/{id}/activate` can. Prefer `GET /api/auth/me`, which returns the kidlearn domain shape.",
      responses: {
        "200": {
          description:
            "The session, or `null` when there is no valid session cookie.",
          content: { "application/json": { schema: { type: "object" } } },
        },
      },
    },
  },
  {
    method: "post",
    path: "/api/auth/sign-out",
    operation: {
      operationId: "signOut",
      tags: ["Auth"],
      summary: "Sign out (better-auth)",
      description:
        "Owned by better-auth. Revokes the parent's session and clears its cookie; an admin signed in to the same browser stays signed in. The active child selection lives on the session row, so it is dropped with it.",
      responses: {
        "200": {
          description: "The session was revoked.",
          content: { "application/json": { schema: { type: "object" } } },
        },
      },
    },
  },
];
