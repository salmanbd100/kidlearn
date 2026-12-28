import { describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";
import { createChild, createParent } from "../../shared/testing/factories.js";
import {
  generateLastCompletedWeekForAllChildren,
  getWeeklyReports,
} from "./weekly-report.service.js";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("the weekly run against Postgres", () => {
  it("writes a report with a note for every child, and a re-run does not duplicate the week", async () => {
    const parent = await createParent();
    const createdAt = new Date(Date.now() - 30 * DAY_MS);
    const ava = await createChild(parent.id, { firstName: "Ava", createdAt });
    await createChild(parent.id, { firstName: "Rafi", createdAt });

    const { childrenFailed, weekStart } =
      await generateLastCompletedWeekForAllChildren();
    await generateLastCompletedWeekForAllChildren();

    expect(childrenFailed).toBe(0);
    const lastWeek = await prisma.weeklyReport.findMany({
      where: { weekStart: new Date(weekStart) },
    });
    expect(lastWeek).toHaveLength(2);
    expect(lastWeek.every(({ note }) => note !== null)).toBe(true);

    const { reports } = await getWeeklyReports(ava);
    expect(reports[0]?.weekStart).toBe(weekStart);
  });
});
