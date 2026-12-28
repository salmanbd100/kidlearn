import { randomUUID } from "node:crypto";
import { PrismaClient } from "@kidlearn/db";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  exampleLesson,
  exampleStory,
  writeDraft,
} from "../../shared/testing/content-drafts.js";
import { resetDatabase } from "../../shared/testing/database.js";
import {
  pushTargetUrl,
  TEST_DATABASE_URL,
} from "../../shared/testing/test-database-url.js";
import { readMigrations } from "./database.js";
import { loadContent } from "./load-content.js";
import { pushContent } from "./push-content.js";

const production = new PrismaClient({
  datasourceUrl: pushTargetUrl(TEST_DATABASE_URL),
});
const PICTURE =
  "https://res.cloudinary.com/test-cloud/image/upload/v1/kidlearn/images/crow.png";
const published = { status: "published" } as const;

async function seedCurriculum(client: PrismaClient) {
  const names = { create: { language: "en", name: "Name" } } as const;
  await client.world.createMany({
    data: ["ocean", "jungle"].map((slug) => ({
      slug,
      name: slug,
      palette: { accent: "#0099cc" },
      ...published,
    })),
  });
  await client.subject.create({
    data: {
      slug: "mathematics",
      name: "Mathematics",
      gradeLevels: ["CLASS_1"],
      ...published,
      translations: names,
      topics: {
        create: {
          slug: "math-numbers",
          name: "Numbers",
          gradeLevels: ["CLASS_1"],
          ...published,
          translations: names,
        },
      },
    },
  });
}

// A developer's long-lived test database can hold a migration from another branch, which the brand-new second one
// never saw. The suite is about content, so it starts from matching lists.
beforeAll(async () => {
  const [here, there] = await Promise.all([
    readMigrations(prisma),
    readMigrations(production),
  ]);
  for (const name of here.filter((one) => !there.includes(one))) {
    await production.$executeRaw`
      INSERT INTO _prisma_migrations (id, checksum, migration_name, finished_at)
      VALUES (${randomUUID()}, '', ${name}, now())`;
  }
});

let lessonId: string;
let quizId: string;
let storyId: string;

beforeEach(async () => {
  await resetDatabase(production);
  await seedCurriculum(prisma);
  await prisma.mediaAsset.create({ data: { kind: "image", url: PICTURE } });

  lessonId = (await loadContent(writeDraft(exampleLesson()))).id;
  storyId = (
    await loadContent(writeDraft({ ...exampleStory(), cover: PICTURE }))
  ).id;
  const lesson = await prisma.lesson.update({
    where: { id: lessonId },
    data: published,
  });
  quizId = lesson.quizId ?? "";
  await prisma.quiz.updateMany({ data: published });
  await prisma.activity.updateMany({ data: published });
  await prisma.story.updateMany({ data: published });
});

afterAll(() => production.$disconnect());

async function push({
  isApplied = true,
  confirm = () => Promise.resolve(true),
}: {
  isApplied?: boolean;
  confirm?: () => Promise<boolean>;
} = {}) {
  const lines: string[] = [];
  const outcome = await pushContent({
    source: prisma,
    target: production,
    isApplied,
    confirm,
    log: (line) => lines.push(line),
  });
  return { outcome, output: lines.join("\n") };
}

const questionsIn = (client: PrismaClient) =>
  client.quizQuestion.findMany({
    where: { quizId },
    orderBy: { sortOrder: "asc" },
  });

async function answerInProduction(questionId: string) {
  const email = "parent@example.com";
  const user = await production.user.create({
    data: { id: "user-1", name: "Parent", email },
  });
  const parent = await production.parent.create({
    data: { googleId: "google-1", email, userId: user.id },
  });
  const child = await production.childProfile.create({
    data: {
      parentId: parent.id,
      firstName: "Mina",
      age: 6,
      gradeLevel: "CLASS_1",
    },
  });
  await production.quizResponse.create({
    data: { childId: child.id, questionId, answer: {}, isCorrect: true },
  });
  await production.lessonProgress.create({
    data: { childId: child.id, lessonId },
  });
}

describe("the first push", () => {
  it("previews without changing anything", async () => {
    const confirm = vi.fn(() => Promise.resolve(true));
    const { outcome, output } = await push({ isApplied: false, confirm });

    expect(outcome).toBe("previewed");
    expect(output).toContain(
      "+ mathematics/math-numbers/example-count-to-five",
    );
    expect(output).toContain("+ example-kind-crow");
    expect(confirm).not.toHaveBeenCalled();
    expect(await production.world.count()).toBe(0);
  });

  it("changes nothing when the host is not confirmed", async () => {
    const { outcome } = await push({ confirm: () => Promise.resolve(false) });

    expect(outcome).toBe("cancelled");
    expect(await production.lesson.count()).toBe(0);
  });

  it("copies everything published, and a repeat finds nothing to do", async () => {
    expect((await push()).outcome).toBe("applied");

    expect(
      await production.lesson.findUnique({
        where: { id: lessonId },
        include: { translations: true, topic: true },
      }),
    ).toMatchObject({
      status: "published",
      updatedBy: null,
      explainer: exampleLesson().explainer,
      topic: { slug: "math-numbers", status: "published" },
      translations: [{}, {}],
    });
    expect(await questionsIn(production)).toEqual(await questionsIn(prisma));
    expect(
      await production.story.findUnique({
        where: { id: storyId },
        include: {
          coverAsset: true,
          pages: { include: { translations: true } },
        },
      }),
    ).toMatchObject({
      coverAsset: { url: PICTURE },
      pages: Array.from({ length: 6 }, () => ({ translations: [{}, {}] })),
    });

    expect((await push()).outcome).toBe("nothing");
  });

  it("uses the worlds and topics production already has, whatever their ids", async () => {
    await seedCurriculum(production);
    const topic = await production.topic.findFirstOrThrow();

    await push();

    expect(await production.topic.count()).toBe(1);
    expect(await production.world.count()).toBe(2);
    expect(
      (await production.lesson.findUniqueOrThrow({ where: { id: lessonId } }))
        .topicId,
    ).toBe(topic.id);
  });

  it("does not send a draft", async () => {
    await prisma.story.updateMany({ data: { status: "draft" } });

    const { output } = await push();

    expect(output).toContain("story example-kind-crow (draft)");
    expect(await production.story.count()).toBe(0);
  });
});

describe("a later push", () => {
  beforeEach(async () => {
    await push();
  });

  it("sends edits and a new question order, leaving children's records alone", async () => {
    const before = await questionsIn(prisma);
    const [first, second] = before;
    if (!first || !second) throw new Error("the quiz has questions");
    await answerInProduction(first.id);
    await prisma.lesson.update({
      where: { id: lessonId },
      data: { title: "Counting" },
    });
    for (const [id, sortOrder] of [
      [first.id, 99],
      [second.id, 0],
      [first.id, 1],
    ] as const) {
      await prisma.quizQuestion.update({ where: { id }, data: { sortOrder } });
    }

    const { output } = await push();

    expect(output).toContain("example-count-to-five: title");
    expect(output).toContain("question order");
    expect((await questionsIn(production)).map((one) => one.id)).toEqual(
      (await questionsIn(prisma)).map((one) => one.id),
    );
    expect(await production.quizResponse.count()).toBe(1);
    expect(await production.lessonProgress.count()).toBe(1);
  });

  it("removes a question nobody has answered", async () => {
    const last = (await questionsIn(prisma)).at(-1);
    await prisma.quizQuestion.delete({ where: { id: last?.id ?? "" } });

    expect((await push()).output).toContain("1 question removed");
    expect(await questionsIn(production)).toHaveLength(7);
  });

  it("skips a lesson whose removed question was answered, and still sends the rest", async () => {
    const last = (await questionsIn(prisma)).at(-1);
    await answerInProduction(last?.id ?? "");
    await prisma.quizQuestion.delete({ where: { id: last?.id ?? "" } });
    await prisma.story.updateMany({ data: { title: "A kinder crow" } });

    const { output } = await push();

    expect(output).toContain("been answered by children in production");
    expect(await questionsIn(production)).toHaveLength(8);
    expect((await production.story.findFirst())?.title).toBe("A kinder crow");
  });

  it("archives in production what was archived here, and deletes nothing", async () => {
    await prisma.lesson.update({
      where: { id: lessonId },
      data: { status: "archived" },
    });

    await push();

    expect(
      await production.lesson.findUnique({ where: { id: lessonId } }),
    ).toMatchObject({ status: "archived" });
  });

  it("warns before overwriting an edit made in production", async () => {
    await production.lesson.update({
      where: { id: lessonId },
      data: { title: "Edited there", updatedBy: "admin@example.com" },
    });
    await production.story.updateMany({ data: { title: "Edited there" } });

    const { output } = await push();

    expect(output.match(/edited in production/g)).toHaveLength(2);
    expect(
      (await production.lesson.findUnique({ where: { id: lessonId } }))?.title,
    ).toBe("Count to five");
  });

  it("lists what only production has, and leaves it alone", async () => {
    const world = await production.world.findFirstOrThrow();
    await production.story.create({
      data: {
        slug: "made-there",
        title: "Made there",
        theme: "Any",
        worldId: world.id,
        ...published,
      },
    });

    const { outcome, output } = await push();

    expect(outcome).toBe("nothing");
    expect(output).toContain("story made-there");
    expect(await production.story.count()).toBe(2);
  });
});

describe("content that cannot be sent", () => {
  it("skips a lesson when a different one holds its address", async () => {
    await seedCurriculum(production);
    const topic = await production.topic.findFirstOrThrow();
    const world = await production.world.findFirstOrThrow();
    await production.lesson.create({
      data: {
        slug: "example-count-to-five",
        title: "Another",
        topicId: topic.id,
        worldId: world.id,
      },
    });

    const { output } = await push();

    expect(output).toContain("already has a different one at this address");
    expect(await production.lesson.count()).toBe(1);
    expect(await production.quiz.count()).toBe(0);
    expect(await production.story.count()).toBe(1);
  });

  it("skips a story whose picture is not on Cloudinary", async () => {
    await prisma.mediaAsset.updateMany({ data: { url: "/dev/crow.png" } });

    const { output } = await push();

    expect(output).toContain("/dev/crow.png is not on our Cloudinary");
    expect(await production.story.count()).toBe(0);
  });

  it("sends a world without its development mascot", async () => {
    const mascot = await prisma.mediaAsset.create({
      data: { kind: "image", url: "/dev/mascot.png" },
    });
    await prisma.world.updateMany({ data: { mascotAssetId: mascot.id } });

    const { output } = await push();

    expect(output).toContain("its mascot here is not on our Cloudinary");
    expect(await production.world.count()).toBe(2);
    expect((await push()).outcome).toBe("nothing");
  });

  it("sends nothing at all when one write fails", async () => {
    // A quiz belongs to one lesson only, so production refuses the second owner halfway through the write.
    await push();
    const lesson = await production.lesson.findUniqueOrThrow({
      where: { id: lessonId },
    });
    await production.lesson.update({
      where: { id: lessonId },
      data: { quizId: null },
    });
    await production.lesson.create({
      data: {
        slug: "holds-the-quiz",
        title: "Holds the quiz",
        topicId: lesson.topicId,
        worldId: lesson.worldId,
        quizId,
      },
    });
    await prisma.world.updateMany({ data: { name: "Renamed" } });

    await expect(push()).rejects.toThrow();
    expect(await production.world.count({ where: { name: "Renamed" } })).toBe(
      0,
    );
  });

  it("stops when production changed between the preview and the answer", async () => {
    await expect(
      push({
        confirm: async () => {
          await seedCurriculum(production);
          return true;
        },
      }),
    ).rejects.toThrow(/changed since the preview/);
    expect(await production.lesson.count()).toBe(0);
  });

  it("refuses when the migrations differ", async () => {
    const name = "29990101000000_only_here";
    await prisma.$executeRaw`
      INSERT INTO _prisma_migrations (id, checksum, migration_name, finished_at)
      VALUES (${randomUUID()}, '', ${name}, now())`;
    try {
      await expect(push()).rejects.toThrow(
        /missing in production: 29990101000000_only_here/,
      );
    } finally {
      await prisma.$executeRaw`DELETE FROM _prisma_migrations WHERE migration_name = ${name}`;
    }
  });
});
