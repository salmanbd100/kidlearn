import type { ChildProfile, ContentStatus, GradeLevel } from "@kidlearn/db";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";
import { createChild, createParent } from "../../shared/testing/factories.js";
import { getStoryForChild, listStoriesForChild } from "./story.service.js";

// A story is visible only when it is published and tagged for the child's grade.

let child: ChildProfile;

beforeEach(async () => {
  const parent = await createParent();
  child = await createChild(parent.id, { gradeLevel: "CLASS_1" });
});

let counter = 0;

async function createStory(
  options: { status?: ContentStatus; gradeLevels?: GradeLevel[] } = {},
) {
  counter += 1;
  return prisma.story.create({
    data: {
      slug: `story-${counter}`,
      title: "The Brave Hen",
      theme: "courage",
      gradeLevels: options.gradeLevels ?? ["CLASS_1"],
      status: options.status ?? "published",
      translations: { create: { language: "en", title: "The Brave Hen" } },
      pages: {
        create: {
          sortOrder: 0,
          translations: {
            create: { language: "en", text: "Once upon a time." },
          },
        },
      },
    },
  });
}

it("lists the oldest story first, so a cover stays where the child left it", async () => {
  const [newer, older] = [await createStory(), await createStory()];
  await prisma.story.update({
    where: { id: older.id },
    data: { createdAt: new Date(Date.UTC(2026, 0, 1)) },
  });

  const listed = await listStoriesForChild(child);

  expect(listed.map(({ id }) => id)).toEqual([older.id, newer.id]);
});

async function reach(storyId: string) {
  const listed = (await listStoriesForChild(child)).some(
    ({ id }) => id === storyId,
  );
  const opened = await getStoryForChild(child, storyId).then(
    () => true,
    () => false,
  );
  return { listed, opened };
}

describe("the story visibility gate against Postgres", () => {
  it("serves a published story for the child's grade", async () => {
    const story = await createStory();

    expect(await reach(story.id)).toEqual({ listed: true, opened: true });
  });

  it.each([
    ["the story is a draft", { status: "draft" as const }],
    ["it is tagged for another grade", { gradeLevels: ["CLASS_2" as const] }],
  ])("hides it when %s", async (_, options) => {
    const story = await createStory(options);

    expect(await reach(story.id)).toEqual({ listed: false, opened: false });
  });

  it("serves the quiz in order, leaving out a question that does not parse", async () => {
    const question = (prompt: string) => ({
      schemaVersion: 1,
      type: "mcq",
      prompt: { en: prompt, bn: prompt },
      options: ["a", "b", "c"].map((id) => ({ id, text: { en: id, bn: id } })),
      correctOptionId: "a",
    });
    const story = await createStory();
    await prisma.story.update({
      where: { id: story.id },
      data: { quiz: [question("One?"), { type: "gone" }, question("Two?")] },
    });

    const { quiz } = await getStoryForChild(child, story.id);

    expect(quiz.map((one) => [one.id, one.definition.prompt.en])).toEqual([
      ["question-1", "One?"],
      ["question-3", "Two?"],
    ]);
  });
});
