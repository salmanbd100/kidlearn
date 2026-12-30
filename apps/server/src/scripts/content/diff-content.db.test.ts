import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  exampleLesson,
  exampleStory,
  writeDraft,
} from "../../shared/testing/content-drafts.js";
import { createCurriculum } from "../../shared/testing/factories.js";
import { diffContent } from "./diff-content.js";
import { loadContent } from "./load-content.js";
import type { UploadImage } from "./local-images.js";

const upload: UploadImage = ({ publicId }) =>
  Promise.resolve(
    `https://res.cloudinary.com/test-cloud/image/upload/v1/${publicId}.png`,
  );

beforeEach(async () => {
  await createCurriculum("published", {
    subject: { slug: "mathematics" },
    topic: { slug: "math-numbers" },
    lesson: { slug: "already-here" },
  });
});

describe("comparing a file with the database", () => {
  it("finds nothing right after a load, local pictures included", async () => {
    const story = writeDraft({ ...exampleStory(), cover: "cover.png" });
    writeFileSync(join(dirname(story), "cover.png"), "cover");
    const lesson = writeDraft(exampleLesson());
    await loadContent(story, { upload });
    await loadContent(lesson);

    expect(await diffContent(story)).toMatchObject({
      kind: "story",
      status: "draft",
      differences: [],
    });
    expect((await diffContent(lesson)).differences).toEqual([]);
  });

  it("names the page an edit in the admin panel changed", async () => {
    const file = writeDraft(exampleStory());
    const { id } = await loadContent(file);
    await prisma.storyPageTranslation.updateMany({
      where: { language: "bn", storyPage: { storyId: id, sortOrder: 2 } },
      data: { text: "নতুন লেখা।" },
    });

    expect((await diffContent(file)).differences).toEqual([
      {
        path: "pages.1.text.bn",
        file: exampleStory().pages[1]?.text.bn,
        database: "নতুন লেখা।",
      },
    ]);
  });

  it("sees a picture that was redrawn under the same name", async () => {
    const file = writeDraft({ ...exampleStory(), cover: "cover.png" });
    const picture = join(dirname(file), "cover.png");
    writeFileSync(picture, "old");
    await loadContent(file, { upload });
    writeFileSync(picture, "new");

    expect(
      (await diffContent(file)).differences.map((one) => one.path),
    ).toEqual(["cover"]);
  });

  it("sees a question that was removed from a lesson", async () => {
    const file = writeDraft(exampleLesson());
    const { id } = await loadContent(file);
    const { quizId } = await prisma.lesson.findUniqueOrThrow({ where: { id } });
    await prisma.quizQuestion.deleteMany({
      where: {
        quizId: quizId ?? "",
        sortOrder: exampleLesson().quiz.length - 1,
      },
    });

    expect((await diffContent(file)).differences).toEqual([
      expect.objectContaining({
        path: `quiz.${exampleLesson().quiz.length - 1}`,
        database: undefined,
      }),
    ]);
  });
});
