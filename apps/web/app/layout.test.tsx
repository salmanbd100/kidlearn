import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readCampaign } from "@/shared/lib/campaign";
import RootLayout from "./layout";

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" });
  return {
    Baloo_Da_2: font,
    Inter: font,
    Noto_Sans_Bengali: font,
    Nunito: font,
  };
});
vi.mock("next/headers", () => ({
  cookies: async () => new Map(),
  headers: async () => new Headers(),
}));
vi.mock("@/shared/components/WebAnalytics", () => ({
  WebAnalytics: () => null,
}));

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

it("remembers the campaign of the link a visitor arrived by, on any page", async () => {
  window.history.replaceState(null, "", "/guide/parent?utm_source=facebook");

  render(await RootLayout({ children: <p>page</p> }), { container: document });
  window.history.replaceState(null, "", "/?signin=parent");

  expect(readCampaign()).toBe("utm_source=facebook");
});
