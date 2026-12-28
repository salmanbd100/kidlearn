import type { ClassProgressReport } from "@kidlearn/types";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ fetchClassProgress: vi.fn() }));
vi.mock("@/features/admin/api/admin-api", () => api);

const { ClassProgressSection } = await import("./ClassProgressSection");

const SUBJECT = {
  subjectId: "bangla",
  slug: "bangla",
  name: { en: "Bangla", bn: "বাংলা" },
  lessons: 4,
  isWithheld: false,
  isAverageScoreWithheld: false,
};
const REPORT: ClassProgressReport = {
  generatedAt: "2026-12-29T06:00:00.000Z",
  classes: [
    {
      gradeLevel: "CLASS_1",
      children: 6,
      isWithheld: false,
      subjects: [
        {
          ...SUBJECT,
          childrenStarted: 6,
          lessonsCompleted: 6,
          percent: 25,
          averageScore: 80,
        },
        {
          ...SUBJECT,
          subjectId: "english",
          slug: "english",
          name: { en: "English", bn: null },
          isWithheld: true,
          childrenStarted: null,
          lessonsCompleted: null,
          percent: null,
          averageScore: null,
          isAverageScoreWithheld: true,
        },
        {
          ...SUBJECT,
          subjectId: "maths",
          slug: "maths",
          name: { en: "Maths", bn: null },
          childrenStarted: 5,
          lessonsCompleted: 3,
          percent: 13,
          averageScore: null,
          isAverageScoreWithheld: true,
        },
      ],
    },
    {
      gradeLevel: "CLASS_2",
      children: 0,
      isWithheld: false,
      subjects: [
        {
          ...SUBJECT,
          childrenStarted: 0,
          lessonsCompleted: 0,
          percent: null,
          averageScore: null,
        },
      ],
    },
    { gradeLevel: "CLASS_3", children: 7, isWithheld: false, subjects: [] },
    { gradeLevel: "CLASS_4", children: 1, isWithheld: true, subjects: [] },
  ],
};

beforeEach(() => {
  api.fetchClassProgress.mockReset();
  api.fetchClassProgress.mockResolvedValue({ ok: true, data: REPORT });
});

describe("ClassProgressSection", () => {
  it("shows a subject's totals under its class", async () => {
    render(<ClassProgressSection refreshes={0} />);

    const card = await screen.findByRole("article", { name: "Class 1" });
    expect(within(card).getByText("6 children")).toBeInTheDocument();
    expect(within(card).getByText("6 of 6")).toBeInTheDocument();
    expect(within(card).getByText("6 of 24")).toBeInTheDocument();
    expect(within(card).getByText("80%")).toBeInTheDocument();
    expect(
      within(card).getByRole("progressbar", { name: "Class 1 Bangla" }),
    ).toHaveAttribute("aria-valuenow", "25");
  });

  it("does not show an empty class as 0%", async () => {
    render(<ClassProgressSection refreshes={0} />);

    const card = await screen.findByRole("article", { name: "Class 2" });
    expect(within(card).getByText("No children yet")).toBeInTheDocument();
    expect(within(card).getByText("No quizzes yet")).toBeInTheDocument();
    expect(within(card).queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("says when a class has no lessons", async () => {
    render(<ClassProgressSection refreshes={0} />);

    const card = await screen.findByRole("article", { name: "Class 3" });
    expect(
      within(card).getByText("No published lessons for this class yet."),
    ).toBeInTheDocument();
  });

  it("says why a small class has no figures", async () => {
    render(<ClassProgressSection refreshes={0} />);

    const card = await screen.findByRole("article", { name: "Class 4" });
    expect(within(card).getByText("1 child")).toBeInTheDocument();
    expect(
      within(card).getByText(/^Too few children to show progress/),
    ).toBeInTheDocument();
  });

  it("says why a subject few children have started has no figures", async () => {
    render(<ClassProgressSection refreshes={0} />);

    const row = await screen.findByRole("row", { name: /^English/ });
    expect(row).toHaveTextContent("It appears once 5 have started.");
    expect(within(row).queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("tells too few scores apart from no quizzes", async () => {
    render(<ClassProgressSection refreshes={0} />);

    const row = await screen.findByRole("row", { name: /^Maths/ });
    expect(row).toHaveTextContent("5 of 6");
    expect(row).toHaveTextContent("Too few scores to show");
  });

  it("offers a retry on failure and re-reads when the page is refreshed", async () => {
    api.fetchClassProgress.mockResolvedValueOnce({ ok: false });
    const { rerender } = render(<ClassProgressSection refreshes={0} />);

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByRole("article", { name: "Class 1" });

    rerender(<ClassProgressSection refreshes={1} />);
    expect(api.fetchClassProgress).toHaveBeenCalledTimes(3);
    await screen.findByRole("article", { name: "Class 1" });
  });
});
