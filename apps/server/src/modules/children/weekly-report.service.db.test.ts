import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import { createChild, createParent } from "../../shared/testing/factories.js";
import {
  generateLastCompletedWeekForAllChildren,
  getWeeklyReports,
} from "./weekly-report.service.js";

// `env` is frozen at import, so the cap is pinned before it is read.
vi.hoisted(() => {
  process.env.AI_PARENT_NOTES_PER_DAY = "2";
});

const provider = vi.hoisted(() => ({ calls: 0 }));

// The provider SDK is the external boundary (general.md §5): the production router, ledger and parent-note cap run
// for real over one fake Gemini whose first answer is a valid note and whose second is a server error.
vi.mock("../admin/ai/providers/router.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../admin/ai/providers/router.js")>();
  const { recordProviderCall } = await import(
    "../admin/ai/providers/record-call.js"
  );
  const { readParentNoteBudget, readProviderBudget, BUCKET_BY_TASK } =
    await import("../admin/ai/rate-guard.js");
  const { ProviderError } = await import("../admin/ai/providers/types.js");

  return {
    ...original,
    router: original.createRouter({
      registry: {
        text: {
          gemini: {
            id: "gemini",
            isConfigured: () => true,
            defaultModel: () => "gemini-test",
            generateStructured: async () => {
              provider.calls += 1;
              if (provider.calls > 1) {
                throw new ProviderError("server_error", "500 from the fake");
              }
              return {
                raw: {
                  en: "{{name}} had a lovely week of learning.",
                  bn: "{{name}} এই সপ্তাহে খুব সুন্দর শিখেছে।",
                },
                usage: { inputTokens: 200, outputTokens: 60 },
                stopReason: "stop",
              };
            },
          },
        },
        image: {},
        tts: {},
        moderation: {},
      },
      routeFor: (task) =>
        task === "parentNote" ? ["gemini"] : original.DEFAULT_ROUTES[task],
      record: (record) => recordProviderCall(record),
      remainingToday: async (id, task) =>
        task === "parentNote"
          ? (await readParentNoteBudget()).remaining
          : (await readProviderBudget(id, BUCKET_BY_TASK[task])).remaining,
      now: () => 0,
    }),
  };
});

const MONTH_AGO = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

describe("the weekly run's AI parent note", () => {
  it("writes one note, falls back on a failed call, and stops calling at the cap", async () => {
    const parent = await createParent();
    const children = await Promise.all(
      ["Ava", "Rafi", "Nadia"].map((firstName) =>
        createChild(parent.id, { firstName, createdAt: MONTH_AGO }),
      ),
    );

    const result = await generateLastCompletedWeekForAllChildren();
    expect(result.childrenFailed).toBe(0);

    const lastWeek = new Date(result.weekStart);
    const reports = await prisma.weeklyReport.findMany({
      where: { weekStart: lastWeek },
      select: { childId: true, aiNote: true, note: true },
    });
    expect(reports).toHaveLength(3);
    // No report is ever without a note: the rule-based one is always written.
    expect(reports.every((report) => report.note !== null)).toBe(true);

    const withNote = reports.filter((report) => report.aiNote !== null);
    expect(withNote).toHaveLength(1);
    // Stored without the name (D4).
    expect(withNote[0]?.aiNote).toMatchObject({
      en: "{{name}} had a lovely week of learning.",
      provider: "gemini",
      promptVersion: "parentNote.v1",
    });
    expect(JSON.stringify(withNote[0]?.aiNote)).not.toMatch(/Ava|Rafi|Nadia/);

    // Two calls — one ok, one server error — and the third child was never sent: the cap held.
    const calls = await prisma.aIProviderCall.findMany({
      select: { task: true, jobId: true, outcome: true },
      orderBy: { createdAt: "asc" },
    });
    expect(provider.calls).toBe(2);
    expect(calls).toEqual([
      { task: "parentNote", jobId: null, outcome: "ok" },
      { task: "parentNote", jobId: null, outcome: "server_error" },
    ]);

    // The gap weeks the run backfilled asked nobody.
    const older = await prisma.weeklyReport.findMany({
      where: { weekStart: { lt: lastWeek } },
      select: { aiNote: true },
    });
    expect(older.every((report) => report.aiNote === null)).toBe(true);

    // The parent reads the note with the child's current first name filled in.
    const child = children.find(({ id }) => id === withNote[0]?.childId);
    if (child === undefined) throw new Error("the note's child is missing");
    await prisma.childProfile.update({
      where: { id: child.id },
      data: { firstName: "Renamed" },
    });
    const read = await getWeeklyReports({ ...child, firstName: "Renamed" });
    expect(read.reports[0]?.aiNote).toEqual({
      en: "Renamed had a lovely week of learning.",
      bn: "Renamed এই সপ্তাহে খুব সুন্দর শিখেছে।",
    });
  });

  it("leaves lesson generation's per-provider text cap untouched", async () => {
    const parent = await createParent();
    await createChild(parent.id, { createdAt: MONTH_AGO });

    await generateLastCompletedWeekForAllChildren();

    const { readProviderBudget } = await import("../admin/ai/rate-guard.js");
    expect((await readProviderBudget("gemini", "text")).used).toBe(0);
    expect(await prisma.aIProviderCall.count()).toBeGreaterThan(0);
  });
});
