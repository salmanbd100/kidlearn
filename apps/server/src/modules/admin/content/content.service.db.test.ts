import {
  type Explainer,
  explainerWithNestedMedia,
  explainerWithNestedMediaUrls,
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
import { transitionContent, updateLesson } from "./content.service.js";

// Spec 44: card images and narration are URLs inside the explainer, not foreign keys, so the publish guard checks them
// with a `url in (…)` lookup on MediaAsset that only a real database can prove.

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

async function unpublishedLesson(explainer?: Explainer) {
  const { lesson } = await createCurriculum("published", {
    lesson: { status: "draft", explainer },
  });
  return lesson;
}

describe("publishing a lesson checks its explainer against Postgres", () => {
  it("refuses a lesson with no explainer", async () => {
    const lesson = await unpublishedLesson();

    expect(await publish(lesson.id)).toMatchObject({
      code: "EXPLAINER_REQUIRED",
    });
  });

  it("refuses card media that is not in the library", async () => {
    const lesson = await unpublishedLesson(validExplainer);

    const details = await publish(lesson.id);

    expect(details).toMatchObject({ code: "UNREGISTERED_ASSET" });
    expect(details?.urls).toEqual(expect.arrayContaining(fixtureUrls()));
  });

  it("publishes once every card asset is in the library", async () => {
    for (const url of fixtureUrls()) {
      await prisma.mediaAsset.create({
        data: { url, kind: url.endsWith(".mp3") ? "audio" : "image" },
      });
    }
    const lesson = await unpublishedLesson(validExplainer);

    expect(await publish(lesson.id)).toBeNull();
  });

  it("publishes a deck of diagrams and examples, which has nothing to look up", async () => {
    const lesson = await unpublishedLesson(validExplainerWithoutMedia);

    expect(await publish(lesson.id)).toBeNull();
  });
});

describe("the publish guard reaches media nested inside a card", () => {
  const nested = explainerWithNestedMediaUrls;

  async function register(urls: string[]) {
    for (const url of urls) {
      await prisma.mediaAsset.create({
        data: { url, kind: url.endsWith(".mp3") ? "audio" : "image" },
      });
    }
  }

  it("names a labelled-image diagram's picture and the Bangla narration when neither is in the library", async () => {
    await register([nested.cardImage, nested.enNarration]);
    const lesson = await unpublishedLesson(explainerWithNestedMedia);

    const details = await publish(lesson.id);

    expect(details).toMatchObject({ code: "UNREGISTERED_ASSET" });
    expect(details?.urls).toHaveLength(2);
    expect(details?.urls).toEqual(
      expect.arrayContaining([nested.diagramImage, nested.bnNarration]),
    );
  });
});

describe("editing a lesson's explainer", () => {
  async function draftLesson(
    explainer?: Explainer,
    explainerSchemaVersion?: number,
  ) {
    const { lesson } = await createCurriculum("published", {
      lesson: { status: "draft", explainer, explainerSchemaVersion },
    });
    return lesson;
  }

  async function storedRow(id: string) {
    const [row] = await prisma.$queryRaw<
      Array<{ isSqlNull: boolean; explainerSchemaVersion: number }>
    >`SELECT "explainer" IS NULL AS "isSqlNull", "explainerSchemaVersion" FROM "Lesson" WHERE "id" = ${id}`;
    return row;
  }

  it("stores a deck sent on the edit, with its schema version", async () => {
    // A version the write must overwrite, so the column default cannot pass for the write.
    const lesson = await draftLesson(undefined, 99);
    const admin = await createAdmin();

    const result = await updateLesson(
      lesson.id,
      { explainer: explainerWithNestedMedia },
      admin.id,
    );

    expect(result.explainer).toEqual(explainerWithNestedMedia);
    const row = await prisma.lesson.findUniqueOrThrow({
      where: { id: lesson.id },
    });
    expect(row.explainer).toEqual(explainerWithNestedMedia);
    expect(row.explainerSchemaVersion).toBe(1);
  });

  // JSON `null` would read back as `null` through Prisma too, so only SQL can tell the two apart.
  it("clears the deck to SQL NULL, not a JSON null, when sent null", async () => {
    const lesson = await draftLesson(validExplainer);
    const admin = await createAdmin();

    const result = await updateLesson(lesson.id, { explainer: null }, admin.id);

    expect(result.explainer).toBeNull();
    expect(await storedRow(lesson.id)).toEqual({
      isSqlNull: true,
      explainerSchemaVersion: 1,
    });
  });

  it("leaves the stored deck alone when the edit does not mention it", async () => {
    const lesson = await draftLesson(validExplainer);
    const admin = await createAdmin();

    await updateLesson(lesson.id, { title: "Counting on, again" }, admin.id);

    const row = await prisma.lesson.findUniqueOrThrow({
      where: { id: lesson.id },
    });
    expect(row.title).toBe("Counting on, again");
    expect(row.explainer).toEqual(validExplainer);
  });
});
