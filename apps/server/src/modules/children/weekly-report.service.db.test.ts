import { CONSENT_VERSION } from "@kidlearn/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { createChild, createParent } from "../../shared/testing/factories.js";
import {
  addLocalDays,
  localDateIn,
  localDateToUtcMidnight,
} from "../../shared/utils/local-date.js";
import {
  generateLastCompletedWeekForAllChildren,
  getWeeklyReports,
} from "./weekly-report.service.js";

// `env` is frozen at import, so the cap is pinned before it is read.
vi.hoisted(() => {
  process.env.AI_PARENT_NOTES_PER_DAY = "2";
});

const provider = vi.hoisted(() => ({ calls: 0, prompts: [] as string[] }));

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
            generateStructured: async ({ user }: { user: string }) => {
              provider.calls += 1;
              provider.prompts.push(user);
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

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_AGO = new Date(Date.now() - 30 * DAY_MS);
const CONSENTED = {
  consentGivenAt: MONTH_AGO,
  consentVersion: CONSENT_VERSION,
};

beforeEach(() => {
  provider.calls = 0;
  provider.prompts = [];
});

async function lastWeekReport(childId: string) {
  return prisma.weeklyReport.findFirstOrThrow({
    where: { childId },
    orderBy: { weekStart: "desc" },
  });
}

describe("the weekly run's AI parent note", () => {
  it("writes one note, falls back on a failed call, and stops calling at the cap", async () => {
    const parent = await createParent(CONSENTED);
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
    const parent = await createParent(CONSENTED);
    await createChild(parent.id, { createdAt: MONTH_AGO });

    await generateLastCompletedWeekForAllChildren();

    const { readProviderBudget } = await import("../admin/ai/rate-guard.js");
    expect((await readProviderBudget("gemini", "text")).used).toBe(0);
    expect(await prisma.aIProviderCall.count()).toBeGreaterThan(0);
  });

  it.each([
    ["never given", { consentGivenAt: null, consentVersion: null }],
    [
      "for an older text",
      { consentGivenAt: MONTH_AGO, consentVersion: "2020-01-v0" },
    ],
  ])(
    "sends nothing to a model when consent is %s, and still writes the report",
    async (_label, consent) => {
      const parent = await createParent(consent);
      const child = await createChild(parent.id, { createdAt: MONTH_AGO });

      await generateLastCompletedWeekForAllChildren();

      expect(provider.calls).toBe(0);
      const report = await lastWeekReport(child.id);
      expect(report.aiNote).toBeNull();
      expect(report.note).not.toBeNull();
    },
  );

  it("keeps a note on a re-run without paying for it again", async () => {
    const parent = await createParent(CONSENTED);
    const child = await createChild(parent.id, { createdAt: MONTH_AGO });
    await generateLastCompletedWeekForAllChildren();
    const first = await lastWeekReport(child.id);
    expect(first.aiNote).not.toBeNull();

    await generateLastCompletedWeekForAllChildren();

    expect((await lastWeekReport(child.id)).aiNote).toEqual(first.aiNote);
    expect(provider.calls).toBe(1);
  });

  it("drops a note whose figures have changed when no new one can be written", async () => {
    const parent = await createParent(CONSENTED);
    const child = await createChild(parent.id, { createdAt: MONTH_AGO });
    await generateLastCompletedWeekForAllChildren();
    const { weekStart, aiNote } = await lastWeekReport(child.id);
    expect(aiNote).not.toBeNull();
    // A late event lands in the week; the fake provider fails from its second call on.
    await prisma.sessionEvent.create({
      data: {
        childId: child.id,
        type: "heartbeat",
        occurredAt: new Date(weekStart.getTime() + 2 * DAY_MS),
      },
    });

    await generateLastCompletedWeekForAllChildren();

    expect(provider.calls).toBe(2);
    expect((await lastWeekReport(child.id)).aiNote).toBeNull();
  });

  it.each([
    ["a streak that has lapsed as 0", 10, 0],
    ["a live streak at its length", 1, 12],
  ])("reports %s", async (_label, daysAgo, expected) => {
    const parent = await createParent(CONSENTED);
    const child = await createChild(parent.id, { createdAt: MONTH_AGO });
    const lastActivityDate = localDateToUtcMidnight(
      addLocalDays(localDateIn(env.APP_TIMEZONE, new Date()), -daysAgo),
    );
    await prisma.streak.create({
      data: { childId: child.id, current: 12, longest: 12, lastActivityDate },
    });

    await generateLastCompletedWeekForAllChildren();

    expect(provider.prompts[0]).toContain(`"streakDays": ${expected}`);
  });
});
