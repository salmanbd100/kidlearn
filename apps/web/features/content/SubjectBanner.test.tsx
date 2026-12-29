import type { SubjectSummaryResponse } from "@kidlearn/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";
import { SubjectBanner } from "./SubjectBanner";

const MATHS: SubjectSummaryResponse = {
  id: "subject_maths",
  slug: "mathematics",
  name: "Mathematics",
  sortOrder: 2,
  icon: "numbers",
  palette: { primary: "#0277BD", secondary: "#80DEEA" },
  mascot: { id: "asset_1", url: "/dev/dolphin.svg", kind: "image" },
};

function renderBanner(
  subject: SubjectSummaryResponse,
  locale: "en" | "bn" = "en",
) {
  resetI18nForTests();
  return render(
    <Providers locale={locale}>
      <SubjectBanner subject={subject} lessonsDone={2} lessonsTotal={3} />
    </Providers>,
  );
}

describe("SubjectBanner", () => {
  it("heads the screen with the subject's name, in its colours, beside its picture", () => {
    renderBanner(MATHS);

    expect(
      screen.getByRole("heading", { level: 1, name: "Mathematics" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveStyle({
      backgroundImage: "linear-gradient(160deg, #0277BD, #80DEEA)",
    });
    expect(screen.getByText("123")).toBeInTheDocument();
  });

  it("still names a subject that has no colours yet", () => {
    renderBanner({ ...MATHS, palette: {} });

    expect(
      screen.getByRole("heading", { name: "Mathematics" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveClass("bg-card");
  });

  it("counts the finished lessons, in the child's own numerals", () => {
    const { unmount } = renderBanner(MATHS);
    expect(screen.getByText("2 of 3 done")).toBeInTheDocument();
    unmount();

    renderBanner(MATHS, "bn");
    expect(screen.getByText("৩টির মধ্যে ২টি শেষ")).toBeInTheDocument();
  });
});
