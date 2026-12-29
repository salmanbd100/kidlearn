import type { ChildProfileResponse, DashboardData } from "@kidlearn/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/shared/components/Providers";
import { resetI18nForTests } from "@/shared/lib/i18n";

const session = vi.hoisted(() => ({ useParentSession: vi.fn() }));
const dashboard = vi.hoisted(() => ({ getDashboard: vi.fn() }));
const api = vi.hoisted(() => ({ listAvatars: vi.fn() }));

vi.mock("@/app/(parent)/context/parent-session", () => session);
vi.mock("@/features/children/dashboard/dashboard-api", () => dashboard);
vi.mock("@/features/parent/parent-api", () => api);

const { DashboardScreen } = await import("./DashboardScreen");

const DATA: DashboardData = {
  learningMinutes: { today: 12, week: 95, month: 310 },
  subjects: [],
  strongestSubjectId: null,
  weakestSubjectId: null,
  recentActivity: [],
};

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
    avatarCharacterId: null,
    createdAt: "2026-07-01T00:00:00.000Z",
    stats: { stars: 12, coins: 5, badges: 1, currentStreak: 3 },
    ...overrides,
  };
}

function renderScreen(profiles: ChildProfileResponse[], selected?: string) {
  session.useParentSession.mockReturnValue({ children: profiles });
  render(
    <Providers locale="en">
      <DashboardScreen selectedChildId={selected} />
    </Providers>,
  );
}

beforeEach(() => {
  resetI18nForTests();
  dashboard.getDashboard.mockReset();
  dashboard.getDashboard.mockResolvedValue({ ok: true, data: DATA });
  api.listAvatars.mockReset();
  api.listAvatars.mockResolvedValue({ ok: true, data: [] });
});

describe("DashboardScreen", () => {
  it("introduces the child with their class and what they have earned", async () => {
    renderScreen([child()]);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Ayaan's progress",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Age 7 · Class 2 · English")).toBeInTheDocument();
    expect(screen.getByText("3 days in a row")).toBeInTheDocument();
    expect(screen.getByText("12 stars")).toBeInTheDocument();
    expect(screen.getByText("1 badge")).toBeInTheDocument();
    expect(await screen.findByText("Learning time")).toBeInTheDocument();
  });

  it("leaves out rewards a new child has not earned rather than showing zeros", async () => {
    renderScreen([
      child({ stats: { stars: 0, coins: 0, badges: 0, currentStreak: 0 } }),
    ]);

    await screen.findByText("Learning time");
    expect(screen.queryByText(/^0 /)).toBeNull();
  });

  it("links to the profile of the child on screen, not the first one", async () => {
    renderScreen(
      [child(), child({ id: "child_2", firstName: "Nadia" })],
      "child_2",
    );

    expect(
      await screen.findByRole("link", { name: "Edit Nadia" }),
    ).toHaveAttribute("href", "/parent/children/child_2/edit");
    await screen.findByText("Learning time");
  });

  it("recovers from a failed load when the parent tries again", async () => {
    dashboard.getDashboard.mockResolvedValueOnce({
      ok: false,
      error: { code: "INTERNAL", message: "boom" },
    });
    renderScreen([child()]);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Learning time")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
