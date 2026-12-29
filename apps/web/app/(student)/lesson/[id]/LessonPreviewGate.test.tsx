import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const LESSON_ID = "33333333-3333-4333-8333-333333333333";

const admin = vi.hoisted(() => ({ fetchAdminMe: vi.fn() }));
vi.mock("@/features/admin/api/admin-api", () => admin);

const parentApi = vi.hoisted(() => ({
  fetchAuthMe: vi.fn(),
  listChildren: vi.fn(),
  listAvatars: vi.fn(),
  activateChild: vi.fn(),
}));
vi.mock("@/features/parent/parent-api", () => parentApi);

const player = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock("@/features/lesson/LessonPlayer", () => ({
  LessonPlayer: (props: Record<string, unknown>) => {
    player.render(props);
    return <p>player</p>;
  },
}));

const guard = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock("../../StudentGuard", async () => {
  const actual =
    await vi.importActual<typeof import("../../StudentGuard")>(
      "../../StudentGuard",
    );
  return {
    ...actual,
    StudentGuard: ({ children }: { children: React.ReactNode }) => {
      guard.render();
      return <>{children}</>;
    },
  };
});

const { LessonPreviewGate } = await import("./LessonPreviewGate");
const { ActiveChildProvider } = await import(
  "@/features/children/active-child"
);

function renderGate(previewLanguage: "en" | "bn" = "en") {
  return render(
    <Providers locale="en">
      {/* As in the `(student)` layout. */}
      <ActiveChildProvider>
        <LessonPreviewGate
          lessonId={LESSON_ID}
          previewLanguage={previewLanguage}
        />
      </ActiveChildProvider>
    </Providers>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  resetI18nForTests();
  const signedOut = {
    ok: false,
    error: { code: "UNAUTHORIZED", message: "no session", status: 401 },
  };
  parentApi.fetchAuthMe.mockResolvedValue(signedOut);
  parentApi.listChildren.mockResolvedValue(signedOut);
  parentApi.listAvatars.mockResolvedValue(signedOut);
});

describe("LessonPreviewGate", () => {
  it("previews for an admin the API confirms", async () => {
    admin.fetchAdminMe.mockResolvedValue({ ok: true, data: { role: "admin" } });

    renderGate();

    await waitFor(() => expect(player.render).toHaveBeenCalled());
    expect(player.render).toHaveBeenCalledWith(
      expect.objectContaining({ isPreview: true, previewLanguage: "en" }),
    );
    // An admin has no child profile, so the guard would bounce them before the player mounts.
    expect(guard.render).not.toHaveBeenCalled();
  });

  it("puts the player's own buttons in the previewed language too", async () => {
    admin.fetchAdminMe.mockResolvedValue({ ok: true, data: { role: "admin" } });

    renderGate("bn");

    await waitFor(() => expect(document.documentElement.lang).toBe("bn"));
  });

  it("keeps the previewed language when a parent is signed in too, with a child who uses the other one", async () => {
    admin.fetchAdminMe.mockResolvedValue({ ok: true, data: { role: "admin" } });
    parentApi.fetchAuthMe.mockResolvedValue({
      ok: true,
      data: { parent: { id: "parent_1" }, activeChildProfileId: "child_1" },
    });
    parentApi.listChildren.mockResolvedValue({
      ok: true,
      data: [{ id: "child_1", preferredLanguage: "bn", readAloud: false }],
    });
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      seen.push(document.documentElement.lang);
    });
    observer.observe(document.documentElement, { attributeFilter: ["lang"] });

    renderGate("en");
    await waitFor(() => expect(player.render).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 200));
    observer.disconnect();

    // Both sides correcting each other would switch the interface back and forth without end.
    expect(document.documentElement.lang).toBe("en");
    expect(seen.length).toBeLessThan(3);
  });

  it("gives a parent the ordinary recorded player, not the preview", async () => {
    // A signed-in parent is nobody to `/api/admin/me`: `?preview=1` was a parental-controls
    // bypass when the flag came from the URL.
    admin.fetchAdminMe.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Not an admin" },
    });

    renderGate();

    await waitFor(() => expect(player.render).toHaveBeenCalled());
    expect(player.render).toHaveBeenCalledWith(
      expect.not.objectContaining({ isPreview: true }),
    );
    expect(guard.render).toHaveBeenCalled();
  });

  it("gives a signed-out visitor the guarded player too", async () => {
    admin.fetchAdminMe.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Sign in" },
    });

    renderGate();

    await waitFor(() => expect(guard.render).toHaveBeenCalled());
    expect(player.render).toHaveBeenCalledWith(
      expect.not.objectContaining({ isPreview: true }),
    );
  });

  it("renders no player at all until the answer lands", () => {
    // Starting in either mode and switching would record a step the preview shouldn't have or drop one the child is owed.
    admin.fetchAdminMe.mockReturnValue(new Promise(() => {}));

    renderGate();

    expect(player.render).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
