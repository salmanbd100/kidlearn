import { afterEach, describe, expect, it, vi } from "vitest";
import { adminSignIn, adminSignOut } from "./admin-api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the admin's own session", () => {
  it.each([
    {
      name: "signs in",
      run: () => adminSignIn("a@example.test", "password-123"),
      path: "/api/admin-auth/sign-in/email",
    },
    {
      name: "signs out",
      run: () => adminSignOut(),
      path: "/api/admin-auth/sign-out",
    },
  ])("$name away from the parent's /api/auth", async ({ run, path }) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await run();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(new URL(String(url)).pathname).toBe(path);
    expect(init).toMatchObject({ method: "POST", credentials: "include" });
  });
});
