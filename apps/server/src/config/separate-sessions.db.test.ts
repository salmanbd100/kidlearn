import { makeSignature } from "better-auth/crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.js";
import { seedAdmin } from "../scripts/seed-admin.js";
import request from "../shared/testing/request.js";
import { adminAuth, auth } from "./auth.js";
import { env } from "./env.js";
import { prisma } from "./prisma.js";

// Real rows, signed cookies and both better-auth handlers: a stubbed `getSession` cannot show which cookie each side reads.

const EMAIL = "reviewer@example.test";
const PASSWORD = "a-long-enough-admin-password";

/** What Google's callback leaves in the browser: a session row and its signed cookie. */
async function parentSignIn(): Promise<string> {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser(
    { email: "parent@example.test", name: "Parent", emailVerified: true },
    { method: "oauth", oauth: { providerId: "google" } },
  );
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "google",
    accountId: "google-sub-parent",
  });
  const { token } = await ctx.internalAdapter.createSession(user.id);
  return signedCookie(ctx.authCookies.sessionToken.name, token, ctx.secret);
}

async function signedCookie(name: string, token: string, secret: string) {
  const signature = await makeSignature(token, secret);
  return `${name}=${encodeURIComponent(`${token}.${signature}`)}`;
}

function setCookies(res: { headers: Record<string, unknown> }): string[] {
  return [res.headers["set-cookie"] ?? []].flat() as string[];
}

function adminSignIn(cookie = "") {
  return request(app)
    .post("/api/admin-auth/sign-in/email")
    .set("Origin", env.WEB_ORIGIN)
    .set("Cookie", cookie)
    .send({ email: EMAIL, password: PASSWORD });
}

function cookiePair(res: { headers: Record<string, unknown> }): string {
  return setCookies(res)[0]?.split(";")[0] ?? "";
}

async function statuses(cookie: string) {
  const [parent, admin] = await Promise.all([
    request(app).get("/api/auth/me").set("Cookie", cookie),
    request(app).get("/api/admin/me").set("Cookie", cookie),
  ]);
  return { parent: parent.status, admin: admin.status };
}

describe("a parent and an admin in the same browser", () => {
  beforeEach(async () => {
    await seedAdmin({ email: EMAIL, password: PASSWORD, name: "Reviewer" });
  });

  it("are both signed in, whichever came first", async () => {
    const parent = await parentSignIn();
    const signIn = await adminSignIn(parent);
    const admin = cookiePair(signIn);

    expect(signIn.status).toBe(200);
    expect(admin.split("=")[0]).not.toBe(parent.split("=")[0]);
    expect(await statuses(`${parent}; ${admin}`)).toEqual({
      parent: 200,
      admin: 200,
    });
  });

  it("each count for their own side only", async () => {
    const parent = await parentSignIn();
    const admin = cookiePair(await adminSignIn());

    expect(await statuses(parent)).toEqual({ parent: 200, admin: 401 });
    expect(await statuses(admin)).toEqual({ parent: 401, admin: 200 });
  });

  it.each([
    { path: "/api/admin-auth/sign-out", left: { parent: 200, admin: 401 } },
    { path: "/api/auth/sign-out", left: { parent: 401, admin: 200 } },
  ])("$path ends that session and leaves the other", async ({ path, left }) => {
    const both = `${await parentSignIn()}; ${cookiePair(await adminSignIn())}`;

    const res = await request(app)
      .post(path)
      .set("Origin", env.WEB_ORIGIN)
      .set("Cookie", both);

    expect(res.status).toBe(200);
    expect(await statuses(both)).toEqual(left);
  });

  it("refuses either session's token moved into the other's cookie", async () => {
    const parentCtx = await auth.$context;
    const adminCtx = await adminAuth.$context;
    await parentSignIn();
    await adminSignIn();
    const rows = await prisma.session.findMany({ include: { user: true } });
    const tokenOf = (email: string) =>
      rows.find((row) => row.user.email === email)?.token ?? "";

    const swapped = [
      await signedCookie(
        parentCtx.authCookies.sessionToken.name,
        tokenOf(EMAIL),
        parentCtx.secret,
      ),
      await signedCookie(
        adminCtx.authCookies.sessionToken.name,
        tokenOf("parent@example.test"),
        adminCtx.secret,
      ),
    ].join("; ");

    expect(await statuses(swapped)).toEqual({ parent: 403, admin: 403 });
  });

  it("offers a password on the admin side alone, and Google on the parent side alone", async () => {
    const password = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Origin", env.WEB_ORIGIN)
      .send({ email: EMAIL, password: PASSWORD });
    const google = await request(app)
      .post("/api/admin-auth/sign-in/social")
      .set("Origin", env.WEB_ORIGIN)
      .send({ provider: "google" });

    expect(password.status).toBeGreaterThanOrEqual(400);
    expect(setCookies(password)).toEqual([]);
    expect(google.status).toBeGreaterThanOrEqual(400);
  });

  it("holds the admin cookie to the same attributes as the parent's", async () => {
    const [cookie] = setCookies(await adminSignIn());

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
  });
});
