import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  exampleLesson,
  exampleStory,
  writeDraft,
} from "../../shared/testing/content-drafts.js";
import { createCurriculum } from "../../shared/testing/factories.js";
import { loadContent } from "./load-content.js";
import { findLoaded, publishContent } from "./publish-content.js";
import { addWaiting, readWaiting, removeWaiting } from "./waiting-list.js";

beforeEach(async () => {
  await createCurriculum("published", {
    subject: { slug: "mathematics" },
    topic: { slug: "math-numbers" },
    lesson: { slug: "already-here" },
  });
});

describe("publishing loaded content", () => {
  it("publishes a story again after --to-draft took it back", async () => {
    const file = writeDraft(exampleStory());
    const first = await loadContent(file);
    expect(first.wasPublished).toBe(false);
    expect(await publishContent(await findLoaded(file))).toBe("published");

    const again = await loadContent(file, { isUnpublishing: true });
    expect(again).toMatchObject({ id: first.id, wasPublished: true });

    expect(await publishContent(again)).toBe("published");
    expect(await publishContent(again)).toBe("already-published");
    expect(
      await prisma.story.findUniqueOrThrow({ where: { id: first.id } }),
    ).toMatchObject({ status: "published" });
  });

  it("publishes a lesson with its activity and quiz", async () => {
    const file = writeDraft(exampleLesson());
    const { id } = await loadContent(file);

    await publishContent(await findLoaded(file));

    expect(
      await prisma.lesson.findUniqueOrThrow({
        where: { id },
        include: { activity: true, quiz: true },
      }),
    ).toMatchObject({
      status: "published",
      activity: { status: "published" },
      quiz: { status: "published" },
    });
  });

  it("refuses what the admin panel refuses, and leaves it a draft", async () => {
    const { id } = await loadContent(writeDraft(exampleStory()));
    await prisma.storyPage.deleteMany({ where: { storyId: id } });

    await expect(publishContent({ kind: "story", id })).rejects.toThrow(
      /at least/,
    );
    expect(
      await prisma.story.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ status: "draft" });
  });

  it("says when a file was never loaded", async () => {
    await expect(findLoaded(writeDraft(exampleStory()))).rejects.toThrow(
      /load it first/,
    );
  });
});

describe("the waiting list", () => {
  it("remembers each entry once until it is removed", () => {
    const folder = mkdtempSync(join(tmpdir(), "kidlearn-waiting-"));
    const crab = { kind: "story", id: "1", slug: "crab" } as const;
    addWaiting({ kind: "story", id: "2", slug: "shells" }, folder);
    addWaiting(crab, folder);
    addWaiting(crab, folder);

    expect(readWaiting(folder).map((one) => one.slug)).toEqual([
      "crab",
      "shells",
    ]);
    removeWaiting("2", folder);
    expect(readWaiting(folder)).toEqual([crab]);
  });
});
