import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LOCALE_COOKIE_NAME,
  localeFromAcceptLanguage,
  readDeviceLocale,
  writeLocaleCookie,
} from "./locale";

describe("localeFromAcceptLanguage", () => {
  it.each([
    ["bn-BD,bn;q=0.9,en;q=0.8", "bn"],
    ["en-US,en;q=0.9,bn;q=0.8", "en"],
    ["en;q=0.5, bn;q=0.9", "bn"],
    ["fr-FR,bn;q=0.4", "bn"],
    ["bn;q=0,en", "en"],
    ["fr-FR", "en"],
    ["*", "en"],
    ["", "en"],
    [null, "en"],
  ])("reads %j as %s", (header, expected) => {
    expect(localeFromAcceptLanguage(header)).toBe(expected);
  });
});

describe("readDeviceLocale", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    // biome-ignore lint/suspicious/noDocumentCookie: jsdom implements document.cookie, not the Cookie Store API.
    document.cookie = `${LOCALE_COOKIE_NAME}=; Max-Age=0; path=/`;
  });

  it("follows the browser until a language is chosen", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["bn-BD", "en"]);
    expect(readDeviceLocale()).toBe("bn");

    writeLocaleCookie("en");
    expect(readDeviceLocale()).toBe("en");
  });
});
