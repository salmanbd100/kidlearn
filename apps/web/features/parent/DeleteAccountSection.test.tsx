import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
const api = vi.hoisted(() => ({
  requestAccountDeletion: vi.fn(),
  confirmAccountDeletion: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/features/parent/parent-api", () => api);

const { DeleteAccountSection } = await import("./DeleteAccountSection");

const TOKEN = "a".repeat(64);

function failure(code: string, status?: number) {
  return { ok: false, error: { code, message: code, status } };
}

function renderSection(locale: "en" | "bn" = "en") {
  const onOutcomeUnknown = vi.fn();
  render(
    <Providers locale={locale}>
      <DeleteAccountSection
        email="parent@example.com"
        onOutcomeUnknown={onOutcomeUnknown}
      />
    </Providers>,
  );
  return { onOutcomeUnknown };
}

function finalButton() {
  return screen.getByRole("button", { name: "Delete everything" });
}

async function openDialog() {
  fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
  await screen.findByRole("dialog");
}

function typeEmail(value: string) {
  fireEvent.change(
    screen.getByLabelText("Type parent@example.com to confirm"),
    {
      target: { value },
    },
  );
}

beforeEach(() => {
  resetI18nForTests();
  router.replace.mockReset();
  api.requestAccountDeletion.mockReset();
  api.confirmAccountDeletion.mockReset();
  api.requestAccountDeletion.mockResolvedValue({
    ok: true,
    data: {
      confirmationToken: TOKEN,
      expiresAt: "2026-12-28T12:15:00.000Z",
    },
  });
  api.confirmAccountDeletion.mockResolvedValue({
    ok: true,
    data: { deleted: true },
  });
});

describe("DeleteAccountSection", () => {
  it("requests a token first and deletes nothing yet", async () => {
    renderSection();
    await openDialog();

    expect(api.requestAccountDeletion).toHaveBeenCalledOnce();
    expect(api.confirmAccountDeletion).not.toHaveBeenCalled();
  });

  it("does not open the confirmation when the request fails", async () => {
    api.requestAccountDeletion.mockResolvedValue(failure("NETWORK_ERROR"));
    renderSection();
    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We can't reach KidLearn right now.",
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the final button disabled until the email is typed", async () => {
    renderSection();
    await openDialog();
    expect(finalButton()).toBeDisabled();

    typeEmail("someone@example.com");
    expect(finalButton()).toBeDisabled();

    // Phone keyboards capitalise the first letter and add a trailing space.
    typeEmail("Parent@example.com ");
    expect(finalButton()).toBeEnabled();
  });

  it("confirms with the issued token, says so, then leaves for the homepage", async () => {
    renderSection();
    await openDialog();
    typeEmail("parent@example.com");
    fireEvent.click(finalButton());

    expect(
      await screen.findByRole("dialog", {
        name: "Your account has been deleted",
      }),
    ).toBeInTheDocument();
    expect(api.confirmAccountDeletion).toHaveBeenCalledWith(TOKEN);
    expect(router.replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Go to the homepage" }));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("cannot be closed while the erasure is running", async () => {
    api.confirmAccountDeletion.mockReturnValue(new Promise(() => {}));
    renderSection();
    await openDialog();
    typeEmail("parent@example.com");
    fireEvent.click(finalButton());

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("asks the parent to start again when the token has expired", async () => {
    api.confirmAccountDeletion.mockResolvedValue(failure("FORBIDDEN", 403));
    const { onOutcomeUnknown } = renderSection();
    await openDialog();
    typeEmail("parent@example.com");
    fireEvent.click(finalButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This confirmation has expired. Close this window and start again.",
    );
    expect(onOutcomeUnknown).not.toHaveBeenCalled();
  });

  it("re-reads the session when the answer never arrived, since the account may be gone", async () => {
    api.confirmAccountDeletion.mockResolvedValue(failure("NETWORK_ERROR"));
    const { onOutcomeUnknown } = renderSection();
    await openDialog();
    typeEmail("parent@example.com");
    fireEvent.click(finalButton());

    await waitFor(() => expect(onOutcomeUnknown).toHaveBeenCalledOnce());
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("starts from a blank field and a fresh token when reopened", async () => {
    renderSection();
    await openDialog();
    typeEmail("parent@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Keep my account" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await openDialog();

    expect(finalButton()).toBeDisabled();
    expect(api.requestAccountDeletion).toHaveBeenCalledTimes(2);
  });

  it("asks in Bangla when that is the interface language", () => {
    renderSection("bn");
    expect(
      screen.getByRole("button", { name: "আমার অ্যাকাউন্ট মুছুন" }),
    ).toBeInTheDocument();
  });
});
