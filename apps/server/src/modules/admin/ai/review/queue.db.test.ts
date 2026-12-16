import { validMcq, validMcqWithoutAudio } from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { prisma } from "../../../../config/prisma.js";
import {
  createAdmin,
  createCurriculum,
} from "../../../../shared/testing/factories.js";
import { getJob, listJobs } from "./queue.js";

const LIST = { status: "awaiting_review", take: 25, skip: 0 } as const;

describe("job provenance in the review queue (FR-AI-08, FR-AI-10)", () => {
  it("labels an MCP draft with its source, requesting admin and self-reported client", async () => {
    const admin = await createAdmin({ name: "Ayesha" });
    const job = await prisma.aIGenerationJob.create({
      data: {
        type: "lesson",
        source: "mcp",
        status: "awaiting_review",
        input: {},
        requestedById: admin.id,
        client: { name: "claude-code", version: "2.1.0", extra: { nested: 1 } },
      },
    });

    const list = await listJobs(LIST);
    const detail = await getJob(job.id);

    for (const view of [list.jobs[0], detail]) {
      expect(view).toMatchObject({
        source: "mcp",
        requestedBy: "Ayesha",
        client: { name: "claude-code", version: "2.1.0" },
      });
    }
  });

  it("labels a Gemini job written before requesters were recorded", async () => {
    await prisma.aIGenerationJob.create({
      data: { type: "story", status: "awaiting_review", input: {} },
    });

    const list = await listJobs(LIST);

    expect(list.jobs[0]).toMatchObject({
      source: "gemini",
      requestedBy: null,
      client: null,
    });
  });

  it("keeps the job when its requesting admin is removed", async () => {
    const admin = await createAdmin();
    const job = await prisma.aIGenerationJob.create({
      data: {
        type: "quiz",
        source: "mcp",
        status: "awaiting_review",
        input: {},
        requestedById: admin.id,
      },
    });

    await prisma.adminUser.delete({ where: { id: admin.id } });

    expect(await getJob(job.id)).toMatchObject({ requestedBy: null });
  });
});

describe("narration blocker (FR-QUIZ-05)", () => {
  async function seedQuizJob(gradeLevels: ("CLASS_1" | "CLASS_4")[]) {
    const job = await prisma.aIGenerationJob.create({
      data: { type: "quiz", status: "awaiting_review", input: {} },
    });
    const quiz = await prisma.quiz.create({ data: { aiJobId: job.id } });
    await createCurriculum("draft", {
      lesson: { gradeLevels, quizId: quiz.id },
    });
    await prisma.quizQuestion.createMany({
      data: [
        {
          quizId: quiz.id,
          format: "mcq",
          definition: validMcq,
          sortOrder: 1,
          aiJobId: job.id,
        },
        {
          quizId: quiz.id,
          format: "mcq",
          definition: validMcqWithoutAudio,
          sortOrder: 2,
          aiJobId: job.id,
        },
      ],
    });
    return job;
  }

  it("blocks a question with no narration when its lesson is for Class 1–2", async () => {
    const job = await seedQuizJob(["CLASS_1"]);

    const { blockers } = await getJob(job.id);

    expect(blockers).toEqual([
      expect.stringMatching(/^Question 2 has no narration/),
    ]);
  });

  it("lets a Class 3–5 question go without narration", async () => {
    const job = await seedQuizJob(["CLASS_4"]);

    const { blockers } = await getJob(job.id);

    expect(blockers).toEqual([]);
  });
});
