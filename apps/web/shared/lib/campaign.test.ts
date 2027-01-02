import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { googleSignInUrl } from "@/features/parent/parent-api";
import { readCampaign, rememberCampaign } from "./campaign";

const SIGN_IN = "http://localhost:4000/api/auth/google";

function visit(path: string) {
  window.history.replaceState(null, "", path);
  rememberCampaign();
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the campaign a visitor came from", () => {
  it("is still known on later pages of the same tab", () => {
    visit("/?utm_source=facebook&utm_campaign=reel-pairing");
    visit("/?signin=parent");

    expect(readCampaign()).toBe(
      "utm_source=facebook&utm_campaign=reel-pairing",
    );
  });

  it("is replaced when the visitor follows another tagged link", () => {
    visit("/?utm_source=facebook");
    visit("/?utm_source=youtube");

    expect(readCampaign()).toBe("utm_source=youtube");
  });

  it("holds nothing but the campaign tags", () => {
    visit("/parent?child=ck123&utm_source=facebook");

    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain("ck123");
  });

  it("is read from the address when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });

    visit("/?utm_source=facebook");
    expect(readCampaign()).toBe("utm_source=facebook");

    visit("/");
    expect(readCampaign()).toBe("");
  });
});

describe("googleSignInUrl", () => {
  it("carries the campaign to the API", () => {
    visit("/?utm_source=facebook&utm_campaign=reel-pairing");
    visit("/?signin=parent");

    expect(googleSignInUrl()).toBe(
      `${SIGN_IN}?utm_source=facebook&utm_campaign=reel-pairing`,
    );
  });

  it("is the plain address for a visitor from nowhere in particular", () => {
    visit("/?signin=parent");

    expect(googleSignInUrl()).toBe(SIGN_IN);
  });
});
