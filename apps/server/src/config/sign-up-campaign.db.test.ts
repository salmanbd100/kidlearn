import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../app.js";
import request from "../shared/testing/request.js";
import { prisma } from "./prisma.js";

// The whole Google round trip against real rows: the source travels inside better-auth's stored OAuth state, which a stub
// cannot prove. Only Google's token endpoint is faked.

const EMAIL = "new-parent@example.test";

function setCookies(res: { headers: Record<string, unknown> }): string {
  return ([res.headers["set-cookie"] ?? []].flat() as string[])
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

function fakeGoogle() {
  // better-auth reads this token without checking its signature, because it comes straight from Google over TLS.
  const idToken = [
    { alg: "RS256" },
    {
      iss: "https://accounts.google.com",
      aud: process.env.GOOGLE_CLIENT_ID,
      sub: "google-sub-new-parent",
      email: EMAIL,
      email_verified: true,
      name: "New Parent",
    },
    {},
  ]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
    .join(".");
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://oauth2.googleapis.com/token")) {
      throw new Error(`unexpected request to ${url}`);
    }
    return Response.json({
      access_token: "access",
      id_token: idToken,
      token_type: "Bearer",
      expires_in: 3600,
      scope: "openid email profile",
    });
  });
}

async function signInWithGoogle(query: string) {
  fakeGoogle();
  const start = await request(app).get(`/api/auth/google${query}`);
  expect(start.status).toBe(302);
  const state = new URL(start.headers.location).searchParams.get("state");

  const callback = await request(app)
    .get("/api/auth/callback/google")
    .query({ code: "code", state })
    .set("Cookie", setCookies(start));
  expect(callback.headers.location).not.toContain("error");

  const session = setCookies(callback);
  const me = await request(app).get("/api/auth/me").set("Cookie", session);
  expect(me.status).toBe(200);
  return session;
}

async function savedCampaign() {
  return prisma.user.findUniqueOrThrow({
    where: { email: EMAIL },
    select: { signUpSource: true, signUpCampaign: true },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("where a new parent came from", () => {
  it("is saved when they sign up", async () => {
    await signInWithGoogle("?utm_source=Facebook&utm_campaign=reel-pairing");

    expect(await savedCampaign()).toEqual({
      signUpSource: "facebook",
      signUpCampaign: "reel-pairing",
    });
  });

  it("is empty when no link named one", async () => {
    await signInWithGoogle("");

    expect(await savedCampaign()).toEqual({
      signUpSource: null,
      signUpCampaign: null,
    });
  });

  it("never changes on a later sign-in", async () => {
    await signInWithGoogle("?utm_source=facebook");
    await signInWithGoogle("?utm_source=youtube&utm_campaign=short-1");

    expect(await savedCampaign()).toEqual({
      signUpSource: "facebook",
      signUpCampaign: null,
    });
  });

  it.each([
    ["an email address", "?utm_source=someone@example.test"],
    ["free text", "?utm_source=Mina%20Rahman"],
    ["a very long value", `?utm_source=${"a".repeat(65)}`],
    ["a repeated tag", "?utm_source=a&utm_source=b"],
  ])("does not keep %s, and still signs the parent in", async (_, query) => {
    await signInWithGoogle(query);

    expect((await savedCampaign()).signUpSource).toBeNull();
  });

  it("keeps a good source beside a campaign it refuses", async () => {
    await signInWithGoogle("?utm_source=facebook&utm_campaign=a%20b");

    expect(await savedCampaign()).toEqual({
      signUpSource: "facebook",
      signUpCampaign: null,
    });
  });

  it("is not sent back to the browser with the session", async () => {
    const session = await signInWithGoogle("?utm_source=facebook");

    const res = await request(app)
      .get("/api/auth/get-session")
      .set("Cookie", session);

    expect(res.body.user.email).toBe(EMAIL);
    expect(res.text).not.toContain("signUp");
  });
});
