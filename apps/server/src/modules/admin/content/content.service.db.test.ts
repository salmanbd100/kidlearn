import {
  type Explainer,
  validExplainer,
  validExplainerWithoutMedia,
} from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import { prisma } from "../../../config/prisma.js";
import { ApiError } from "../../../shared/errors/errors.js";
import {
  createAdmin,
  createCurriculum,
} from "../../../shared/testing/factories.js";
import { transitionContent } from "./content.service.js";

// Spec 44: card images and narration are URLs inside the explainer, not foreign keys, so the publish guard finds their
// review jobs with a `url in (…)` lookup on MediaAsset that only a real database can prove.

function fixtureUrls(): string[] {
  return [...JSON.stringify(validExplainer).matchAll(/"url":"([^"]+)"/g)].map(
    (match) => match[1] as string,
  );
}

async function publish(lessonId: string) {
  const admin = await createAdmin();
  return transitionContent("lessons", lessonId, "published", admin.id).then(
    () => null,
    (error: unknown) => {
      if (!(error instanceof ApiError)) throw error;
      return error.details as { code: string; [key: string]: unknown };
    },
  );
}

async function approvedLesson(explainer?: Explainer) {
  const { lesson } = await createCurriculum("published", {
    lesson: { status: "approved", explainer },
  });
  return lesson;
}

describe("publishing a lesson checks its explainer against Postgres", () => {
  it("refuses a lesson with no explainer", async () => {
    const lesson = await approvedLesson();

    expect(await publish(lesson.id)).toMatchObject({
      code: "EXPLAINER_REQUIRED",
    });
  });

  it("refuses card media that is not in the library", async () => {
    const lesson = await approvedLesson(validExplainer);

    const details = await publish(lesson.id);

    expect(details).toMatchObject({ code: "UNREGISTERED_ASSET" });
    expect(details?.urls).toEqual(expect.arrayContaining(fixtureUrls()));
  });

  it("refuses a card picture from an AI job that has not been approved", async () => {
    const job = await prisma.aIGenerationJob.create({
      data: { type: "image", status: "awaiting_review", input: {} },
    });
    for (const url of fixtureUrls()) {
      await prisma.mediaAsset.create({
        data: {
          url,
          kind: url.endsWith(".mp3") ? "audio" : "image",
          aiJobId: url.endsWith(".png") ? job.id : null,
        },
      });
    }
    const lesson = await approvedLesson(validExplainer);

    expect(await publish(lesson.id)).toMatchObject({
      code: "AI_REVIEW_REQUIRED",
      jobId: job.id,
    });
    expect(
      (await prisma.lesson.findUniqueOrThrow({ where: { id: lesson.id } }))
        .status,
    ).toBe("approved");
  });

  it("publishes once every card asset is in the library and reviewed", async () => {
    for (const url of fixtureUrls()) {
      await prisma.mediaAsset.create({
        data: { url, kind: url.endsWith(".mp3") ? "audio" : "image" },
      });
    }
    const lesson = await approvedLesson(validExplainer);

    expect(await publish(lesson.id)).toBeNull();
  });

  it("publishes a deck of diagrams and examples, which has nothing to look up", async () => {
    const lesson = await approvedLesson(validExplainerWithoutMedia);

    expect(await publish(lesson.id)).toBeNull();
  });
});
