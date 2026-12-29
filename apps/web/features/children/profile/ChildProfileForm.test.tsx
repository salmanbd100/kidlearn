import type {
  AvatarCharacterResponse,
  ChildProfileResponse,
} from "@kidlearn/types";
import { ChildProfileCreateSchema } from "@kidlearn/types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import type { ApiResult } from "@/shared/api/api-client";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const api = vi.hoisted(() => ({
  listAvatars: vi.fn(),
  listChildCharacters: vi.fn(),
}));

vi.mock("@/features/parent/parent-api", () => ({
  listAvatars: api.listAvatars,
  listChildCharacters: api.listChildCharacters,
}));

const { ChildProfileForm } = await import("./ChildProfileForm");

const AVATARS: AvatarCharacterResponse[] = [
  {
    id: "char_lion",
    slug: "leo-the-lion",
    name: "Leo the Lion",
    imageUrl: null,
  },
  {
    id: "char_owl",
    slug: "ollie-the-owl",
    name: "Ollie the Owl",
    imageUrl: null,
  },
];

function child(
  overrides: Partial<ChildProfileResponse> = {},
): ChildProfileResponse {
  return {
    id: "child_1",
    firstName: "Ayaan",
    age: 7,
    gradeLevel: "CLASS_2",
    preferredLanguage: "en",
    readAloud: true,
    avatarCharacterId: "char_lion",
    createdAt: "2026-07-01T00:00:00.000Z",
    stats: { stars: 0, coins: 0, badges: 0, currentStreak: 0 },
    ...overrides,
  };
}

function created(): ApiResult<ChildProfileResponse> {
  return { ok: true, data: child() };
}

type SubmitSpy = Mock<
  (values: unknown) => Promise<ApiResult<ChildProfileResponse>>
>;

async function renderForm({
  initial,
  onSubmit = vi.fn(async () => created()) as SubmitSpy,
  onSaved = vi.fn(),
  locale = "en",
}: {
  initial?: ChildProfileResponse;
  onSubmit?: SubmitSpy;
  onSaved?: (child: ChildProfileResponse) => void;
  locale?: "en" | "bn";
} = {}) {
  render(
    <Providers locale={locale}>
      <ChildProfileForm
        initial={initial}
        // The prop is typed to the schema's output; the stub is looser so it can record anything.
        onSubmit={onSubmit as never}
        onSaved={onSaved}
        submitLabel="Create profile"
      />
    </Providers>,
  );
  // The avatar options arrive from the API, so nothing can be selected until they
  // have loaded.
  await waitFor(() =>
    expect(
      screen.getByRole("radio", { name: /Leo the Lion/ }),
    ).toBeInTheDocument(),
  );
  return { onSubmit, onSaved };
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Create profile" }));
}

function typeName(value: string) {
  fireEvent.change(screen.getByLabelText("First name"), {
    target: { value },
  });
}

function chooseAvatar(name: string) {
  fireEvent.click(screen.getByRole("radio", { name: `Choose ${name}` }));
}

describe("ChildProfileForm", () => {
  beforeEach(() => {
    resetI18nForTests();
    api.listAvatars.mockReset();
    api.listAvatars.mockResolvedValue({ ok: true, data: AVATARS });
    // The edit form reads the per-child list, the only one that knows which earned characters may be worn.
    api.listChildCharacters.mockReset();
    api.listChildCharacters.mockResolvedValue({
      ok: true,
      data: {
        characters: AVATARS.map((avatar) => ({
          ...avatar,
          isDefault: true,
          isUnlocked: true,
        })),
      },
    });
  });

  it("refuses to submit without a first name", async () => {
    const { onSubmit } = await renderForm();

    chooseAvatar("Leo the Lion");
    submit();

    await waitFor(() =>
      expect(
        screen.getByText("Please enter your child's first name."),
      ).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("refuses to submit without an avatar", async () => {
    const { onSubmit } = await renderForm();

    typeName("Ayaan");
    submit();

    await waitFor(() =>
      expect(screen.getByText("Please choose an avatar.")).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a name past the schema's length limit, quoting that limit", async () => {
    const { onSubmit } = await renderForm();

    // `maxLength` on the input stops a human at 50, but not a paste handler or a
    // pre-filled edit, so the schema is still the thing that decides.
    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "a".repeat(51) },
    });
    chooseAvatar("Leo the Lion");
    submit();

    await waitFor(() =>
      expect(
        screen.getByText(
          "That name is too long — please use 50 characters or fewer.",
        ),
      ).toBeInTheDocument(),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps age inside the 6–10 range the schema allows", async () => {
    await renderForm();

    const younger = screen.getByRole("button", { name: "Younger" });
    const older = screen.getByRole("button", { name: "Older" });

    // Starts at the floor, so there is nowhere down to go.
    expect(screen.getByText("6 years old")).toBeInTheDocument();
    expect(younger).toBeDisabled();

    for (let step = 0; step < 4; step++) fireEvent.click(older);
    expect(screen.getByText("10 years old")).toBeInTheDocument();
    // And nowhere up: a control that cannot express an illegal value beats validating afterwards.
    expect(older).toBeDisabled();
  });

  it("submits a payload the shared schema accepts unchanged", async () => {
    const { onSubmit } = await renderForm();

    typeName("  Ayaan  ");
    fireEvent.click(screen.getByRole("button", { name: "Older" }));
    fireEvent.click(screen.getByRole("radio", { name: "Class 1" }));
    fireEvent.click(screen.getByRole("radio", { name: "বাংলা" }));
    chooseAvatar("Ollie the Owl");
    submit();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    const [payload] = onSubmit.mock.calls[0];

    expect(payload).toEqual({
      // Trimmed by the schema, not by the form.
      firstName: "Ayaan",
      age: 7,
      gradeLevel: "CLASS_1",
      preferredLanguage: "bn",
      readAloud: true,
      avatarCharacterId: "char_owl",
    });
    // The real contract: whatever this form sends, the server's validator accepts.
    expect(ChildProfileCreateSchema.safeParse(payload).success).toBe(true);
  });

  it("starts a new profile in the language the parent is reading", async () => {
    await renderForm({ locale: "bn" });

    expect(screen.getByRole("radio", { name: "বাংলা" })).toBeChecked();
  });

  it("keeps a saved profile's language whatever the parent is reading", async () => {
    await renderForm({ initial: child(), locale: "bn" });

    expect(screen.getByRole("radio", { name: "English" })).toBeChecked();
  });

  describe("read-aloud switch (FR-PROF-08)", () => {
    function readAloudSwitch() {
      return screen.getByRole("switch", {
        name: "Read text aloud automatically",
      });
    }

    it("follows the class on a new profile until the parent sets it", async () => {
      await renderForm();

      expect(readAloudSwitch()).toBeChecked();
      fireEvent.click(screen.getByRole("radio", { name: "Class 3" }));
      expect(readAloudSwitch()).not.toBeChecked();
      fireEvent.click(screen.getByRole("radio", { name: "Class 2" }));
      expect(readAloudSwitch()).toBeChecked();
    });

    it("keeps the parent's choice when the class changes afterwards", async () => {
      const { onSubmit } = await renderForm();

      fireEvent.click(readAloudSwitch());
      fireEvent.click(screen.getByRole("radio", { name: "Class 2" }));
      expect(readAloudSwitch()).not.toBeChecked();

      typeName("Ayaan");
      chooseAvatar("Leo the Lion");
      submit();
      await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
      expect(onSubmit.mock.calls[0][0]).toMatchObject({
        gradeLevel: "CLASS_2",
        readAloud: false,
      });
    });

    it("never rewrites a saved profile's setting from its class", async () => {
      await renderForm({
        initial: child({ gradeLevel: "CLASS_1", readAloud: false }),
      });

      expect(readAloudSwitch()).not.toBeChecked();
      fireEvent.click(screen.getByRole("radio", { name: "Class 2" }));
      expect(readAloudSwitch()).not.toBeChecked();
    });

    it("tells the parent the speaker still works when it is off", async () => {
      await renderForm();

      expect(readAloudSwitch()).toHaveAccessibleDescription(
        "Your child can still tap the speaker on any text.",
      );
    });
  });

  it("offers every class from 1 to 5", async () => {
    await renderForm();

    const classes = screen.getAllByRole("radio", { name: /^Class \d$/ });
    expect(classes.map((radio) => radio.getAttribute("value"))).toEqual([
      "CLASS_1",
      "CLASS_2",
      "CLASS_3",
      "CLASS_4",
      "CLASS_5",
    ]);
  });

  it("shows the saved class of a Class 5 child as chosen", async () => {
    await renderForm({ initial: child({ gradeLevel: "CLASS_5" }) });

    expect(screen.getByRole("radio", { name: "Class 5" })).toBeChecked();
  });

  it("pre-fills every field from an existing profile", async () => {
    await renderForm({
      initial: child({
        firstName: "Nadia",
        age: 8,
        gradeLevel: "CLASS_1",
        preferredLanguage: "bn",
        avatarCharacterId: "char_owl",
      }),
    });

    expect(screen.getByLabelText("First name")).toHaveValue("Nadia");
    expect(screen.getByText("8 years old")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Class 1" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "বাংলা" })).toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Choose Ollie the Owl" }),
    ).toBeChecked();
  });

  /** Creation reads the starter set; an existing profile reads its own list, the only one that knows what is earned. */
  describe("where the avatars come from", () => {
    it("reads the starter set when creating a profile", async () => {
      await renderForm();

      expect(api.listAvatars).toHaveBeenCalledTimes(1);
      expect(api.listChildCharacters).not.toHaveBeenCalled();
    });

    it("reads this child's own list when editing", async () => {
      await renderForm({ initial: child() });

      expect(api.listChildCharacters).toHaveBeenCalledWith("child_1");
      expect(api.listAvatars).not.toHaveBeenCalled();
    });

    it("shows a locked character as an unselectable silhouette", async () => {
      api.listChildCharacters.mockResolvedValue({
        ok: true,
        data: {
          characters: [
            { ...AVATARS[0], isDefault: true, isUnlocked: true },
            {
              id: "char_monkey",
              slug: "mia-the-monkey",
              name: "Mia the Monkey",
              imageUrl: null,
              isDefault: false,
              isUnlocked: false,
            },
          ],
        },
      });

      await renderForm({ initial: child() });

      // Shown, not hidden — a picker listing only what a child already has
      // cannot show them what there is to earn.
      expect(
        screen.getByRole("button", {
          name: "Mia the Monkey — keep learning to unlock",
        }),
      ).toBeInTheDocument();
      // But not a choice: it is outside the radio group entirely, so a keyboard
      // user never arrows onto an option that refuses to take.
      expect(
        screen.queryByRole("radio", { name: "Choose Mia the Monkey" }),
      ).not.toBeInTheDocument();
    });

    it("plays a gentle line rather than an error when a locked one is tapped", async () => {
      api.listChildCharacters.mockResolvedValue({
        ok: true,
        data: {
          characters: [
            { ...AVATARS[0], isDefault: true, isUnlocked: true },
            {
              id: "char_monkey",
              slug: "mia-the-monkey",
              name: "Mia the Monkey",
              imageUrl: null,
              isDefault: false,
              isUnlocked: false,
            },
          ],
        },
      });
      const { onSubmit } = await renderForm({ initial: child() });

      fireEvent.click(
        screen.getByRole("button", {
          name: "Mia the Monkey — keep learning to unlock",
        }),
      );

      // No error text, no selection change, and nothing submitted: a locked
      // character is something to look forward to, not a mistake.
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(
        screen.getByRole("radio", { name: "Choose Leo the Lion" }),
      ).toBeChecked();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it("clears a field's error as soon as the field changes", async () => {
    await renderForm();

    submit();
    await waitFor(() =>
      expect(
        screen.getByText("Please enter your child's first name."),
      ).toBeInTheDocument(),
    );

    typeName("A");

    expect(
      screen.queryByText("Please enter your child's first name."),
    ).toBeNull();
  });

  it("reports the five-profile cap when the server rejects the create", async () => {
    const onSubmit: SubmitSpy = vi.fn(
      async (): Promise<ApiResult<ChildProfileResponse>> => ({
        ok: false,
        // The cap arrives as a plain 409 CONFLICT, not a CHILD_LIMIT_REACHED code.
        error: {
          code: "CONFLICT",
          message: "Profile limit reached (5)",
          status: 409,
        },
      }),
    );
    await renderForm({ onSubmit });

    typeName("Ayaan");
    chooseAvatar("Leo the Lion");
    submit();

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "You've reached the maximum of 5 children. Delete a profile to add another.",
      ),
    );
  });

  it("hands the saved profile back to its caller", async () => {
    const { onSaved } = await renderForm();

    typeName("Ayaan");
    chooseAvatar("Leo the Lion");
    submit();

    await waitFor(() =>
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({ id: "child_1" }),
      ),
    );
  });

  it("stays busy after a successful save, until the caller navigates away", async () => {
    const { onSaved } = await renderForm();

    typeName("Ayaan");
    chooseAvatar("Leo the Lion");
    submit();

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(screen.getByRole("button", { name: "Saving…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("is ready to submit again after a failed save", async () => {
    await renderForm({
      onSubmit: vi.fn(async () => ({
        ok: false as const,
        error: { code: "INTERNAL", message: "boom", status: 500 },
      })),
    });

    typeName("Ayaan");
    chooseAvatar("Leo the Lion");
    submit();

    await screen.findByRole("alert");
    expect(
      screen.getByRole("button", { name: "Create profile" }),
    ).not.toHaveAttribute("aria-busy");
  });

  it("says so plainly when no avatar is available to choose", async () => {
    api.listAvatars.mockResolvedValue({ ok: true, data: [] });
    render(
      <Providers locale="en">
        <ChildProfileForm
          onSubmit={async () => created()}
          onSaved={vi.fn()}
          submitLabel="Create profile"
        />
      </Providers>,
    );

    await waitFor(() =>
      expect(
        screen.getByText(
          "No avatars are available right now. Please try again in a moment.",
        ),
      ).toBeInTheDocument(),
    );
  });

  it("reports a failed avatar load as an error, not as no avatars, and retries", async () => {
    api.listAvatars
      .mockResolvedValueOnce({
        ok: false,
        error: { code: "INTERNAL", message: "boom", status: 500 },
      })
      .mockResolvedValueOnce({ ok: true, data: AVATARS });
    render(
      <Providers locale="en">
        <ChildProfileForm
          onSubmit={async () => created()}
          onSaved={vi.fn()}
          submitLabel="Create profile"
        />
      </Providers>,
    );

    expect(
      await screen.findByText("Something went wrong. Please try again."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "No avatars are available right now. Please try again in a moment.",
      ),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("radio", { name: "Choose Leo the Lion" }),
    ).toBeInTheDocument();
    expect(api.listAvatars).toHaveBeenCalledTimes(2);
  });

  it("keeps every control at the 44px parent touch minimum", async () => {
    await renderForm();

    expect(screen.getByLabelText("First name")).toHaveClass("h-11");
    expect(screen.getByRole("button", { name: "Older" })).toHaveClass(
      "size-11",
    );
  });
});
