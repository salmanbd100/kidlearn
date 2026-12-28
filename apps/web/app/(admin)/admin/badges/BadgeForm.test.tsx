import type { AdminBadge } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BadgeForm } from "./BadgeForm";

const SUBJECT_BADGE: AdminBadge = {
  id: "badge-1",
  slug: "bangla-reader",
  name: "Bangla Reader",
  description: null,
  ruleType: "lessons_completed_in_subject",
  rule: { subjectSlug: "bangla", count: "all" },
  iconAssetId: null,
  iconUrl: null,
  status: "published",
};

describe("BadgeForm", () => {
  it("edits a subject badge and submits only the parameters its rule takes", () => {
    const onSubmit = vi.fn();
    render(
      <BadgeForm
        existing={SUBJECT_BADGE}
        isBusy={false}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );

    const subject = screen.getByLabelText("Subject slug");
    expect(subject).toHaveValue("bangla");
    expect(screen.queryByLabelText("Topic slug")).not.toBeInTheDocument();
    expect(screen.getByLabelText("How many")).toHaveAccessibleDescription(
      /in the subject for the child's class/,
    );

    fireEvent.change(subject, { target: { value: "english" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        ruleType: "lessons_completed_in_subject",
        rule: { subjectSlug: "english", count: "all" },
      }),
    );
  });
});
