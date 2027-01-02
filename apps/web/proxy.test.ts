// `unstable_doesMiddlewareMatch`, not the `unstable_doesProxyMatch` the v16 docs name: 16.2.9 still exports only the old name.
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

/** `DEV_SITE_BASIC_AUTH` is read at module scope, so each case loads a fresh copy of the module. */
async function proxyWith(
  credential: string | undefined,
  headers: HeadersInit = {},
) {
  vi.resetModules();
  if (credential === undefined) {
    vi.stubEnv("DEV_SITE_BASIC_AUTH", undefined);
  } else {
    vi.stubEnv("DEV_SITE_BASIC_AUTH", credential);
  }
  const { proxy } = await import("./proxy");
  return proxy(new NextRequest("https://dev.kidlearn.net/parent", { headers }));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("dev site basic auth", () => {
  it("challenges an unauthenticated request when the credential is set", async () => {
    const res = await proxyWith("dev:hunter2");

    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toBe(
      'Basic realm="kidlearn dev"',
    );
  });

  it("passes a request carrying the matching credential", async () => {
    const res = await proxyWith("dev:hunter2", {
      authorization: `Basic ${btoa("dev:hunter2")}`,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("www-authenticate")).toBeNull();
  });

  it("accepts a credential containing characters outside Latin-1", async () => {
    const res = await proxyWith("dev:pässwörd€", {
      authorization: `Basic ${Buffer.from("dev:pässwörd€", "utf8").toString("base64")}`,
    });

    expect(res.status).toBe(200);
  });

  it("challenges a request carrying the wrong credential", async () => {
    const res = await proxyWith("dev:hunter2", {
      authorization: `Basic ${btoa("dev:wrong")}`,
    });

    expect(res.status).toBe(401);
  });

  it("does not gate production, where the credential is unset", async () => {
    const res = await proxyWith(undefined);

    expect(res.status).toBe(200);
    expect(res.headers.get("www-authenticate")).toBeNull();
  });
});

describe("?lang= in a link", () => {
  async function visit(url: string, headers: HeadersInit = {}) {
    vi.resetModules();
    vi.stubEnv("DEV_SITE_BASIC_AUTH", undefined);
    const { proxy } = await import("./proxy");
    return proxy(new NextRequest(url, { headers }));
  }

  it("remembers the language and drops only that parameter", async () => {
    const res = await visit("https://kidlearn.net/?signin=parent&lang=bn");

    expect(res.headers.get("location")).toBe(
      "https://kidlearn.net/?signin=parent",
    );
    expect(res.cookies.get("kidlearn_locale")?.value).toBe("bn");
  });

  it("keeps the campaign tags of a link in a Bangla post", async () => {
    const res = await visit(
      "https://kidlearn.net/?lang=bn&utm_source=facebook&utm_campaign=reel-pairing",
    );

    expect(res.headers.get("location")).toBe(
      "https://kidlearn.net/?utm_source=facebook&utm_campaign=reel-pairing",
    );
  });

  it("keeps a language the visitor already chose", async () => {
    const res = await visit("https://kidlearn.net/?lang=bn", {
      cookie: "kidlearn_locale=en",
    });

    expect(res.headers.get("location")).toBe("https://kidlearn.net/");
    expect(res.cookies.get("kidlearn_locale")).toBeUndefined();
  });

  it("leaves an admin preview's language for the page to read", async () => {
    const res = await visit("https://kidlearn.net/lesson/1?preview=1&lang=bn");

    expect(res.status).toBe(200);
    expect(res.cookies.get("kidlearn_locale")).toBeUndefined();
  });

  it("ignores a language we do not have", async () => {
    const res = await visit("https://kidlearn.net/?lang=fr");

    expect(res.status).toBe(200);
  });
});

/** The cases above call `proxy()` directly and would pass if the matcher stopped matching, silently un-gating the dev site; these use Next's own matching. */
describe("the paths the gate covers", () => {
  async function matches(url: string) {
    const { config } = await import("./proxy");
    return unstable_doesMiddlewareMatch({ config, url });
  }

  it.each(["/", "/parent", "/select-profile", "/subject/1"])(
    "runs on %s",
    async (url) => {
      expect(await matches(url)).toBe(true);
    },
  );

  it.each(["/_next/static/chunks/main.js", "/_next/image", "/favicon.ico"])(
    "does not run on %s",
    async (url) => {
      expect(await matches(url)).toBe(false);
    },
  );
});
