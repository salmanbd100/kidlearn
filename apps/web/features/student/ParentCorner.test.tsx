import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { LOCALE_COOKIE_NAME } from "@/shared/lib/locale";

// Two faces: on `/select-profile` the corner shows the grown-up's picture and name; elsewhere the picture alone. Both open the same door.

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const navigation = vi.hoisted(() => ({ pathname: "/home" }));
const api = vi.hoisted(() => ({
  fetchAuthMe: vi.fn(),
  listChildren: vi.fn(),
  listAvatars: vi.fn(),
  activateChild: vi.fn(),
  updateChild: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => navigation.pathname,
}));
vi.mock("@/features/parent/parent-api", () => api);

const { ActiveChildProvider } = await import(
  "@/features/children/active-child"
);
const { ParentCorner } = await import("./ParentCorner");

const MIM = {
  id: "child_1",
  firstName: "Mim",
  age: 7,
  gradeLevel: "CLASS_2",
  preferredLanguage: "en",
  readAloud: false,
  avatarCharacterId: "char_lion",
  createdAt: "2026-07-01T00:00:00.000Z",
  stats: { stars: 0, coins: 0, badges: 0, currentStreak: 0 },
};

const PARENT = {
  id: "parent_1",
  email: "salman@example.com",
  name: "Salman Rahman",
  avatarUrl: null,
};

function corner() {
  return (
    <Providers locale="en">
      <ActiveChildProvider>
        <ParentCorner />
      </ActiveChildProvider>
    </Providers>
  );
}

function renderCorner() {
  return render(corner());
}

describe("ParentCorner", () => {
  beforeEach(() => {
    resetI18nForTests();
    for (const fn of Object.values(api)) fn.mockReset();
    router.push.mockReset();
    navigation.pathname = "/home";

    api.fetchAuthMe.mockResolvedValue({
      ok: true,
      data: { parent: PARENT, activeChildProfileId: null },
    });
    api.listChildren.mockResolvedValue({ ok: true, data: [] });
    api.listAvatars.mockResolvedValue({ ok: true, data: [] });
  });

  it("names the grown-up on the profile-select screen", async () => {
    navigation.pathname = "/select-profile";
    renderCorner();

    await screen.findByText("Salman Rahman");
    // The accessible name stays the same on both faces: what the button does has
    // not changed, only how much it says out loud.
    expect(
      screen.getByRole("button", { name: "For grown-ups" }),
    ).toBeInTheDocument();
  });

  it("falls back to a generic label for an account Google gave no name", async () => {
    navigation.pathname = "/select-profile";
    api.fetchAuthMe.mockResolvedValue({
      ok: true,
      data: {
        parent: { ...PARENT, name: null },
        activeChildProfileId: null,
      },
    });
    renderCorner();

    await screen.findByText("Grown-ups");
  });

  it("shows the grown-up's picture without a name on a screen a child is playing on", async () => {
    api.fetchAuthMe.mockResolvedValue({
      ok: true,
      data: {
        parent: {
          ...PARENT,
          avatarUrl: "https://lh3.googleusercontent.com/a/photo",
        },
        activeChildProfileId: null,
      },
    });
    renderCorner();

    const button = screen.getByRole("button", { name: "For grown-ups" });
    await waitFor(() =>
      expect(button.querySelector("img")?.getAttribute("src")).toContain(
        "photo",
      ),
    );
    expect(screen.queryByText("Salman Rahman")).not.toBeInTheDocument();
  });

  it("shows initials when Google gave no photo", async () => {
    renderCorner();

    expect(await screen.findByText("SR")).toBeInTheDocument();
  });

  it("shows a plain person icon rather than a half-built chip before the session loads", () => {
    navigation.pathname = "/select-profile";
    // `fetchAuthMe` never settles: the very first paint has no parent yet.
    api.fetchAuthMe.mockReturnValue(new Promise(() => {}));
    renderCorner();

    expect(
      screen.getByRole("button", { name: "For grown-ups" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Salman Rahman")).not.toBeInTheDocument();
  });

  it("opens the parent area when the chip is tapped", async () => {
    navigation.pathname = "/select-profile";
    renderCorner();

    await screen.findByText("Salman Rahman");
    fireEvent.click(screen.getByRole("button", { name: "For grown-ups" }));

    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/parent/children"),
    );
  });

  it.each([
    "/lesson/33333333-3333-4333-8333-333333333333",
    "/stories/55555555-5555-4555-8555-555555555555",
  ])("stays out of the way on the full-screen player at %s", (pathname) => {
    // These screens put their own exit in the same corner, and this one sat on top of it.
    navigation.pathname = pathname;
    renderCorner();

    expect(
      screen.queryByRole("button", { name: "For grown-ups" }),
    ).not.toBeInTheDocument();
  });

  it("still shows on the story library", () => {
    navigation.pathname = "/stories";
    renderCorner();

    expect(
      screen.getByRole("button", { name: "For grown-ups" }),
    ).toBeInTheDocument();
  });

  it("opens the parent area from the picture alone too", async () => {
    navigation.pathname = "/home";
    renderCorner();

    fireEvent.click(screen.getByRole("button", { name: "For grown-ups" }));

    // No prompt stands between the tap and the parent area any more, on either
    // appearance of this control.
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith("/parent/children"),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  describe("the language switch", () => {
    beforeEach(() => {
      // biome-ignore lint/suspicious/noDocumentCookie: jsdom implements document.cookie, not the Cookie Store API.
      document.cookie = `${LOCALE_COOKIE_NAME}=; Max-Age=0; path=/`;
      api.fetchAuthMe.mockResolvedValue({
        ok: true,
        data: { parent: PARENT, activeChildProfileId: MIM.id },
      });
      api.listChildren.mockResolvedValue({ ok: true, data: [MIM] });
      api.updateChild.mockResolvedValue({
        ok: true,
        data: { ...MIM, preferredLanguage: "bn" },
      });
    });

    it("saves the language on the playing child's profile, not on the device", async () => {
      renderCorner();

      fireEvent.click(
        await screen.findByRole("button", { name: "Switch to বাংলা" }),
      );

      expect(
        await screen.findByRole("button", { name: /English/ }),
      ).toBeInTheDocument();
      expect(api.updateChild).toHaveBeenCalledWith(MIM.id, {
        preferredLanguage: "bn",
      });
      expect(document.cookie).not.toContain(`${LOCALE_COOKIE_NAME}=bn`);
    });

    it("says so and stays in the old language when the save fails", async () => {
      api.updateChild.mockResolvedValue({
        ok: false,
        error: { code: "NETWORK", message: "x" },
      });
      renderCorner();

      fireEvent.click(
        await screen.findByRole("button", { name: "Switch to বাংলা" }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "The language did not change.",
      );
      expect(
        screen.getByRole("button", { name: "Switch to বাংলা" }),
      ).toBeInTheDocument();
    });

    it("changes only the device on the picker, where nobody is playing yet", async () => {
      navigation.pathname = "/select-profile";
      renderCorner();

      fireEvent.click(
        await screen.findByRole("button", { name: "Switch to বাংলা" }),
      );

      expect(
        await screen.findByRole("button", { name: /English/ }),
      ).toBeInTheDocument();
      expect(api.updateChild).not.toHaveBeenCalled();
      expect(document.cookie).toContain(`${LOCALE_COOKIE_NAME}=bn`);
    });

    it("keeps the picker in the device's chosen language after a reload, whoever played last", async () => {
      // biome-ignore lint/suspicious/noDocumentCookie: as above.
      document.cookie = `${LOCALE_COOKIE_NAME}=bn; path=/`;
      navigation.pathname = "/select-profile";
      renderCorner();

      expect(
        await screen.findByRole("button", { name: /English/ }),
      ).toBeInTheDocument();
    });

    it("leaves a failed save behind on the screen it happened on", async () => {
      api.updateChild.mockResolvedValue({
        ok: false,
        error: { code: "NETWORK", message: "x" },
      });
      const { rerender } = renderCorner();
      fireEvent.click(
        await screen.findByRole("button", { name: "Switch to বাংলা" }),
      );
      await screen.findByRole("alert");

      navigation.pathname = "/stories";
      rerender(corner());

      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("saves once when tapped twice", async () => {
      api.updateChild.mockReturnValue(new Promise(() => {}));
      renderCorner();

      const button = await screen.findByRole("button", {
        name: "Switch to বাংলা",
      });
      fireEvent.click(button);
      fireEvent.click(button);

      expect(api.updateChild).toHaveBeenCalledTimes(1);
    });

    it("waits for the session, which says whose language it would change", () => {
      api.fetchAuthMe.mockReturnValue(new Promise(() => {}));
      renderCorner();

      expect(screen.queryByRole("button", { name: /Switch to/ })).toBeNull();
    });
  });
});
