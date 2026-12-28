import type { ReviewReportEnvelope } from "@kidlearn/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { prisma } from "../../../config/prisma.js";
import { createAdmin } from "../../../shared/testing/factories.js";
import { approveJob } from "./review/decide.js";
import { runGenerationJob } from "./run-generation-job.js";

const reviewDraft = vi.hoisted(() => vi.fn());
vi.mock("./review/judge.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./review/judge.js")>()),
  reviewDraft,
}));

const scored = (score: number) => ({ score, rationale: "Because." });
const UNSAFE: ReviewReportEnvelope = {
  status: "complete",
  judge: { provider: "openai", model: "m", promptVersion: "review.v1" },
  moderation: { status: "complete", flagged: true, categories: ["violence"] },
  report: {
    classFit: scored(1),
    nctbAlignment: scored(1),
    factualAccuracy: scored(1),
    languageQuality: { en: scored(1) },
    safety: { ...scored(1), concerns: ["Frightening"] },
    issues: [],
  },
};

const Schema = z.object({ title: z.string() }).strict();

function run(onPersisted: () => void = () => {}) {
  return runGenerationJob({
    type: "quiz",
    input: {},
    schema: Schema,
    generate: async () => ({
      raw: { title: "Counting" },
      usage: { inputTokens: 1, outputTokens: 1 },
    }),
    persist: async ({ title }, jobId, tx) => {
      const quiz = await tx.quiz.create({ data: { title, aiJobId: jobId } });
      onPersisted();
      return { quizId: quiz.id };
    },
  });
}

beforeEach(() => {
  reviewDraft.mockReset();
  reviewDraft.mockResolvedValue(UNSAFE);
});

describe("the review report and the draft's rows (spec 47 D1)", () => {
  it("commit together", async () => {
    const { jobId } = await run();

    const job = await prisma.aIGenerationJob.findUniqueOrThrow({
      where: { id: jobId },
      include: { quizzes: true },
    });
    expect(job.status).toBe("awaiting_review");
    expect(job.reviewReport).toEqual(UNSAFE);
    expect(job.quizzes).toHaveLength(1);
  });

  it("roll back together", async () => {
    const { jobId } = await run(() => {
      throw new Error("write failed half-way");
    });

    const job = await prisma.aIGenerationJob.findUniqueOrThrow({
      where: { id: jobId },
      include: { quizzes: true },
    });
    expect(job.status).toBe("failed");
    expect(job.reviewReport).toBeNull();
    expect(job.quizzes).toEqual([]);
  });
});

describe("the review report is advisory (FR-AI-07)", () => {
  it("lets a human approve a flagged draft scored 1 of 5 for safety", async () => {
    const admin = await createAdmin();
    const { jobId } = await run();

    const result = await approveJob(jobId, admin.id);

    expect(result.job).toMatchObject({
      status: "approved",
      review: {
        status: "complete",
        minScore: 1,
        flagged: true,
        moderationStatus: "complete",
      },
    });
  });
});
