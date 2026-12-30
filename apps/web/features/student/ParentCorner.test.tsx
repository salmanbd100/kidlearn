import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

// Two faces: on `/select-profile` the corner shows the grown-up's picture and name; elsewhere the picture alone. Both open the same door.

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const navigation = vi.hoisted(() => ({ pathname: "/home" }));
const api = vi.hoisted(() => ({
  fetchAuthMe: vi.fn(),
  listChildren: vi.fn(),
  listAvatars: vi.fn(),
  activateChild: vi.fn(),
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

const PARENT = {
  id: "parent_1",
  email: "salman@example.com",
  name: "Salman Rahman",
  avatarUrl: null,
};

function renderCorner() {
  render(
    <Providers locale="en">
      <ActiveChildProvider>
        <ParentCorner />
      </ActiveChildProvider>
    </Providers>,
  );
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
});
