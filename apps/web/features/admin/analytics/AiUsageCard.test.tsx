import type { AiUsage } from "@kidlearn/types";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiUsageCard } from "./AiUsageCard";

const api = vi.hoisted(() => ({ fetchAiUsage: vi.fn() }));
vi.mock("@/features/admin/api/admin-api", () => api);

function usage(overrides: Partial<AiUsage> = {}): AiUsage {
  return {
    window: {
      days: 7,
      from: "2026-12-21T18:00:00.000Z",
      to: "2026-12-28T18:00:00.000Z",
    },
    byProvider: [],
    byTask: [],
    capsToday: [
      { provider: "anthropic", bucket: "text", used: 0, cap: 40 },
      { provider: "gemini", bucket: "text", used: 0, cap: 200 },
    ],
    parentNotesToday: { used: 0, cap: 0 },
    unpricedModels: [],
    generatedAt: "2026-12-28T05:41:09.204Z",
    ...overrides,
  };
}

const POPULATED = usage({
  byProvider: [
    {
      provider: "anthropic",
      calls: 38,
      inputTokens: 61_420,
      outputTokens: 40_912,
      estimatedCostUsd: 0.532,
      failureRate: 0.053,
      fallbackRate: 0,
    },
    {
      provider: "gemini",
      calls: 412,
      inputTokens: 318_204,
      outputTokens: 96_118,
      estimatedCostUsd: null,
      failureRate: 0.031,
      fallbackRate: 0.02,
    },
  ],
  byTask: [
    {
      task: "lesson",
      provider: "anthropic",
      calls: 38,
      estimatedCostUsd: 0.532,
      p50LatencyMs: 14_210,
      p95LatencyMs: 31_877,
    },
  ],
  capsToday: [
    { provider: "anthropic", bucket: "text", used: 40, cap: 40 },
    { provider: "gemini", bucket: "text", used: 170, cap: 200 },
  ],
  parentNotesToday: { used: 12, cap: 200 },
  unpricedModels: ["gemini:gemini-3.6-flash"],
});

beforeEach(() => {
  api.fetchAiUsage.mockReset();
});

describe("AiUsageCard", () => {
  it("says so when there were no calls in the window", async () => {
    api.fetchAiUsage.mockResolvedValue({ ok: true, data: usage() });

    render(<AiUsageCard />);

    expect(
      await screen.findByText("No AI calls in the last 7 days."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    // The parent note's cap is 0: off, said in words rather than an empty bar.
    expect(
      screen.getByRole("meter", {
        name: "Weekly parent notes · all providers",
      }),
    ).toHaveAttribute("aria-valuetext", "0 of 0, off");
  });

  it("shows per-provider and per-task figures, with an unknown cost as a dash, never $0", async () => {
    api.fetchAiUsage.mockResolvedValue({ ok: true, data: POPULATED });

    render(<AiUsageCard />);

    const byProvider = await screen.findByRole("table", {
      name: "By provider, last 7 days",
    });
    const gemini = within(byProvider).getByRole("row", { name: /Gemini/ });
    expect(gemini).toHaveTextContent("412");
    expect(gemini).toHaveTextContent("—");
    expect(gemini).not.toHaveTextContent("$0");
    expect(
      within(byProvider).getByRole("row", { name: /Anthropic/ }),
    ).toHaveTextContent("US$0.53");

    const byTask = screen.getByRole("table", { name: "By task, last 7 days" });
    expect(
      within(byTask).getByRole("row", { name: /lesson/ }),
    ).toHaveTextContent("31.9 s");
  });

  it("names the models it has no price for", async () => {
    api.fetchAiUsage.mockResolvedValue({ ok: true, data: POPULATED });

    render(<AiUsageCard />);

    expect(
      await screen.findByText(/No list price for gemini:gemini-3\.6-flash/),
    ).toBeInTheDocument();
  });

  it("states a full or nearly full cap in words beside the meter", async () => {
    api.fetchAiUsage.mockResolvedValue({ ok: true, data: POPULATED });

    render(<AiUsageCard />);

    expect(
      await screen.findByRole("meter", { name: "Anthropic · text" }),
    ).toHaveAttribute("aria-valuetext", "40 of 40, cap reached");
    expect(
      screen.getByRole("meter", { name: "Gemini · text" }),
    ).toHaveAttribute("aria-valuetext", "170 of 200, nearly full");
  });

  it("asks for 30 days when the toggle is switched", async () => {
    api.fetchAiUsage.mockResolvedValue({ ok: true, data: usage() });
    render(<AiUsageCard />);
    await screen.findByText("No AI calls in the last 7 days.");
    fireEvent.click(screen.getByRole("button", { name: "30 days" }));

    expect(api.fetchAiUsage).toHaveBeenLastCalledWith(30);
  });

  it("keeps the chosen window when the earlier request answers last", async () => {
    const answers = new Map<number, (value: unknown) => void>();
    api.fetchAiUsage.mockImplementation(
      (days: number) =>
        new Promise((resolve) => {
          answers.set(days, resolve);
        }),
    );
    const answer = (days: number) =>
      act(async () => {
        const { window } = usage();
        answers.get(days)?.({
          ok: true,
          data: usage({ window: { ...window, days } }),
        });
      });
    render(<AiUsageCard />);
    fireEvent.click(screen.getByRole("button", { name: "30 days" }));

    await answer(30);
    await answer(7);

    expect(
      screen.getByText("No AI calls in the last 30 days."),
    ).toBeInTheDocument();
  });

  it("offers a retry when the usage cannot be loaded", async () => {
    api.fetchAiUsage.mockResolvedValue({
      ok: false,
      error: { status: 500, code: "INTERNAL", message: "boom" },
    });

    render(<AiUsageCard />);

    expect(
      await screen.findByText("Could not load AI usage."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });
});
