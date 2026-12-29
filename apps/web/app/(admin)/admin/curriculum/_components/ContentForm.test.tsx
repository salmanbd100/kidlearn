import type { AdminSubject } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ContentForm } from "./ContentForm";

const SUBJECT: AdminSubject = {
  id: "bbbbbbbb-0000-4000-8000-000000000001",
  slug: "bangla",
  name: "Bangla",
  status: "draft",
  palette: { primary: "#2e7d32", secondary: "#a5d6a7" },
  icon: "bangla",
  mascotAssetId: null,
  sortOrder: 0,
  gradeLevels: ["CLASS_1"],
  translations: { en: "Bangla", bn: "বাংলা" },
  updatedBy: null,
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
};

function renderForm(
  overrides: Partial<Parameters<typeof ContentForm>[0]> = {},
) {
  const onSubmit = vi.fn();
  render(
    <ContentForm
      resource="subjects"
      isBusy={false}
      onSubmit={onSubmit}
      onCancel={vi.fn()}
      {...overrides}
    />,
  );
  return onSubmit;
}

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "Create draft" }));

const fill = (label: RegExp | string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("ContentForm", () => {
  it("carries no required attribute on a locale field", () => {
    renderForm();

    // Both panels are mounted and neither may be `required`.
    expect(
      screen.getByLabelText("Name a child sees (English)"),
    ).not.toBeRequired();
    expect(
      screen.getByLabelText("Name a child sees (Bangla)"),
    ).not.toBeRequired();
  });

  it("refuses to submit with a locale missing, and says which", () => {
    const onSubmit = renderForm();

    fill("Slug", "letters");
    fill("Internal name", "Letters");
    fill("Name a child sees (English)", "Letters");
    fireEvent.click(screen.getByRole("button", { name: "Class 2" }));

    submit();

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Add the Bangla name a child sees before saving.",
    );
  });

  it("switches to the offending locale so the field is reachable", () => {
    renderForm();

    fill("Slug", "letters");
    fill("Internal name", "Letters");
    fill("Name a child sees (English)", "Letters");
    fireEvent.click(screen.getByRole("button", { name: "Class 2" }));
    submit();

    expect(screen.getByRole("button", { name: "Bangla" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByLabelText("Name a child sees (Bangla)")).toBeVisible();
  });

  it("submits both locales once each is filled", () => {
    const onSubmit = renderForm();

    fill("Slug", "letters");
    fill("Internal name", "Letters");
    fill("Name a child sees (English)", "Letters");
    fill("Name a child sees (Bangla)", "অক্ষর");
    fireEvent.click(screen.getByRole("button", { name: "Class 2" }));
    submit();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: "letters",
        name: "Letters",
        translations: { en: "Letters", bn: "অক্ষর" },
        gradeLevels: ["CLASS_2"],
      }),
    );
  });

  it("never sends a status — publishing has one door", () => {
    const onSubmit = renderForm();

    fill("Slug", "letters");
    fill("Internal name", "Letters");
    fill("Name a child sees (English)", "Letters");
    fill("Name a child sees (Bangla)", "অক্ষর");
    fireEvent.click(screen.getByRole("button", { name: "Class 2" }));
    submit();

    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty("status");
  });

  it("locks the slug on edit — it is in the URL of anything published", () => {
    renderForm({
      existing: { ...SUBJECT, status: "published" },
    });

    expect(screen.getByLabelText("Slug")).toBeDisabled();
  });

  it("sends the colours and picture a subject was given", () => {
    const onSubmit = renderForm({ existing: SUBJECT });

    expect(screen.getByLabelText("First colour")).toHaveValue("#2e7d32");
    fill("Second colour", "#ffcc80");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Picture" }), {
      key: "Enter",
    });
    fireEvent.click(screen.getByRole("option", { name: "Light bulb" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        palette: { primary: "#2e7d32", secondary: "#ffcc80" },
        icon: "idea",
      }),
    );
  });

  it("shows the home-page card of every class the subject is taught in", () => {
    renderForm({ existing: { ...SUBJECT, gradeLevels: ["CLASS_2"] } });
    const cards = () =>
      screen.getAllByRole("listitem").map((card) => card.textContent);

    expect(cards()).toEqual(["কখগClass 2"]);

    fireEvent.click(screen.getByRole("button", { name: "Class 1" }));

    expect(cards()).toEqual(["অClass 1", "কখগClass 2"]);
  });

  it("warns when another subject already has the picture", () => {
    renderForm({
      existing: { ...SUBJECT, id: "music", name: "Music" },
      subjects: [SUBJECT],
    });

    expect(
      screen.getByText(/^Bangla already uses this picture/),
    ).toBeInTheDocument();
  });

  it("does not warn a subject about its own picture, or about the shared book", () => {
    renderForm({ existing: SUBJECT, subjects: [SUBJECT] });
    renderForm({
      existing: { ...SUBJECT, id: "music", icon: "book" },
      subjects: [{ ...SUBJECT, icon: "book" }],
    });

    expect(screen.queryByText(/already uses this picture/)).toBeNull();
  });

  it("asks for no colours on a topic, and sends none", () => {
    const onSubmit = renderForm({ resource: "topics", subjectId: SUBJECT.id });

    expect(screen.queryByLabelText("First colour")).toBeNull();
    fill("Slug", "vowels");
    fill("Internal name", "Vowels");
    fill("Name a child sees (English)", "Vowels");
    fill("Name a child sees (Bangla)", "স্বরবর্ণ");
    fireEvent.click(screen.getByRole("button", { name: "Class 1" }));
    submit();

    const [draft] = onSubmit.mock.calls[0];
    expect(draft).not.toHaveProperty("palette");
    expect(draft).not.toHaveProperty("icon");
  });
});
