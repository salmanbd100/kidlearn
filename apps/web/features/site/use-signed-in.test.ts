import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const parentApi = vi.hoisted(() => ({ fetchAuthMe: vi.fn() }));
const adminApi = vi.hoisted(() => ({ fetchAdminMe: vi.fn() }));

vi.mock("@/features/parent/parent-api", () => parentApi);
vi.mock("@/features/admin/api/admin-api", () => adminApi);

const { useSignedIn } = await import("./use-signed-in");

const SIGNED_IN = { ok: true, data: {} };

function failure(status: number | undefined) {
  return {
    ok: false,
    error: { code: "FORBIDDEN", message: "no", status },
  };
}

beforeEach(() => {
  parentApi.fetchAuthMe.mockReset().mockResolvedValue(failure(401));
  adminApi.fetchAdminMe.mockReset().mockResolvedValue(failure(401));
});

describe("useSignedIn", () => {
  it("starts unknown, so the page renders before the probes settle", () => {
    parentApi.fetchAuthMe.mockReturnValue(new Promise(() => {}));
    adminApi.fetchAdminMe.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useSignedIn());

    expect(result.current).toEqual({ parent: "unknown", admin: "unknown" });
  });

  it.each([
    { parent: "signedIn", admin: "signedIn" },
    { parent: "signedIn", admin: "signedOut" },
    { parent: "signedOut", admin: "signedIn" },
    { parent: "signedOut", admin: "signedOut" },
  ])("reports parent $parent and admin $admin", async (expected) => {
    if (expected.parent === "signedIn") {
      parentApi.fetchAuthMe.mockResolvedValue(SIGNED_IN);
    }
    if (expected.admin === "signedIn") {
      adminApi.fetchAdminMe.mockResolvedValue(SIGNED_IN);
    }

    const { result } = renderHook(() => useSignedIn());

    await waitFor(() => expect(result.current).toEqual(expected));
  });

  it("treats a session the server refuses as signed out", async () => {
    parentApi.fetchAuthMe.mockResolvedValue(failure(403));
    adminApi.fetchAdminMe.mockResolvedValue(failure(403));

    const { result } = renderHook(() => useSignedIn());

    await waitFor(() =>
      expect(result.current).toEqual({
        parent: "signedOut",
        admin: "signedOut",
      }),
    );
  });

  it("keeps a side unknown when its probe cannot be answered, without holding up the other", async () => {
    parentApi.fetchAuthMe.mockResolvedValue(failure(undefined));
    adminApi.fetchAdminMe.mockResolvedValue(SIGNED_IN);

    const { result } = renderHook(() => useSignedIn());

    await waitFor(() =>
      expect(result.current).toEqual({ parent: "unknown", admin: "signedIn" }),
    );
  });

  it("asks once, without the default retries, so a cold API does not hold the page for a minute", async () => {
    renderHook(() => useSignedIn());

    for (const probe of [parentApi.fetchAuthMe, adminApi.fetchAdminMe]) {
      await waitFor(() => expect(probe).toHaveBeenCalledOnce());
      expect(probe).toHaveBeenCalledWith(
        expect.objectContaining({ retries: 0 }),
      );
    }
  });
});
