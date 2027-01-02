import { type BetterAuthOptions, betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, getOAuthState } from "better-auth/api";
import { env } from "./env.js";
import { prisma } from "./prisma.js";
import { toSignUpCampaign } from "./sign-up-campaign.js";

/** Floor for an admin password, enforced both here and in the seed script. */
export const ADMIN_MIN_PASSWORD_LENGTH = 12;

/** Days, in seconds — used for the session lifetime below. */
const SESSION_EXPIRES_IN_SECONDS = 60 * 60 * 24 * 30;
/** How stale a session may get before a request slides its expiry forward. */
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24;

/** Measured from the session's `createdAt`, which better-auth never moves, so activity cannot extend it (parents' 30-day expiry slides). */
export const ADMIN_SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

/** Signs a user out everywhere: every session row goes, so every cookie for them stops resolving. */
export async function revokeAllSessions(userId: string): Promise<number> {
  const { count } = await prisma.session.deleteMany({ where: { userId } });
  return count;
}

// Only admins hold a password; parents sign in with Google alone.
async function hasPasswordSignIn(userId: string): Promise<boolean> {
  const account = await prisma.account.findFirst({
    where: { userId, providerId: "credential" },
    select: { id: true },
  });
  return account !== null;
}

function adminSessionCap(createdAt: Date | string | undefined): Date {
  const start = createdAt ? new Date(createdAt).getTime() : Date.now();
  return new Date(start + ADMIN_SESSION_MAX_AGE_MS);
}

/** Common to both sign-ins. They share one `user` and one `session` table, so every rule on a session row belongs here. */
const sharedOptions = {
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  // Locks the OAuth origin check and cookie usage to the one browser origin
  // this API answers, matching the CORS allowlist in app.ts.
  trustedOrigins: [env.WEB_ORIGIN],
  // Off, not just implicit: the seeded admin is `emailVerified`, so a Google sign-in on the admin's address
  // would otherwise be linked onto the admin user and hand out an admin session without the password.
  account: {
    accountLinking: { enabled: false },
    // Encrypted at rest with BETTER_AUTH_SECRET, so a leaked dump or backup does not hand out live Google tokens.
    encryptOAuthTokens: true,
  },
  session: {
    expiresIn: SESSION_EXPIRES_IN_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
    additionalFields: {
      // Server-side session state, not a client header: a tampered header could address
      // another parent's child.
      activeChildProfileId: {
        type: "string",
        required: false,
        // Never let a client write this through better-auth's own session
        // update endpoint — only our validated route may set it.
        input: false,
      },
    },
  },
  hooks: {
    // A password change must sign out whoever else holds the old password, so the opt-in is forced on: better-auth then
    // deletes every session and issues the caller a fresh one.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/change-password") return;
      return {
        context: { body: { ...ctx.body, revokeOtherSessions: true } },
      };
    }),
  },
  // The cap lives on the row itself so better-auth's own endpoints honour it, not just `requireAdmin`.
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          if (!(await hasPasswordSignIn(session.userId))) return;
          return {
            data: { ...session, expiresAt: adminSessionCap(session.createdAt) },
          };
        },
      },
      update: {
        // `before` sees only the changed fields, not whose session it is; a slide is pulled back here instead.
        after: async (session) => {
          if (!(await hasPasswordSignIn(session.userId))) return;
          const cap = adminSessionCap(session.createdAt);
          if (new Date(session.expiresAt).getTime() <= cap.getTime()) return;
          await prisma.session.updateMany({
            where: { id: session.id },
            data: { expiresAt: cap },
          });
        },
      },
    },
  },
  advanced: {
    // httpOnly + sameSite=lax are better-auth defaults; pinned explicitly so a
    // future upstream default change cannot silently loosen them.
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
    },
  },
} satisfies BetterAuthOptions;

/** Parents: Google alone, at `/api/auth`. */
export const auth = betterAuth({
  ...sharedOptions,
  user: {
    additionalFields: {
      // `input: false`: set only by the hook below. `returned: false`: for the admin list, not for the session.
      signUpSource: {
        type: "string",
        required: false,
        input: false,
        returned: false,
      },
      signUpCampaign: {
        type: "string",
        required: false,
        input: false,
        returned: false,
      },
    },
  },
  databaseHooks: {
    ...sharedOptions.databaseHooks,
    user: {
      create: {
        // Creation is the sign-up, so a later sign-in from another post cannot change where a family came from.
        before: async (user, ctx) => {
          // Outside a request better-auth has no OAuth state to read, and asking for it throws.
          if (!ctx) return;
          // Checked again here: `POST /sign-in/social` lets any client put its own data in the state.
          return {
            data: { ...user, ...toSignUpCampaign(await getOAuthState()) },
          };
        },
      },
    },
  },
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },
});

/** Not under `/api/admin`: that router sits behind `requireAdmin`, which nobody signing in can pass yet. */
export const ADMIN_AUTH_BASE_PATH = "/api/admin-auth";

/**
 * Admins: a password alone. An instance of its own because a browser keeps one value per cookie name: sharing the
 * parents' cookie meant each sign-in replaced the other.
 */
export const adminAuth = betterAuth({
  ...sharedOptions,
  basePath: ADMIN_AUTH_BASE_PATH,
  /** The only thing in this API that authenticates with a password. */
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: ADMIN_MIN_PASSWORD_LENGTH,
  },
  advanced: { ...sharedOptions.advanced, cookiePrefix: "kidlearn-admin" },
});
