import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { Prisma, PrismaClient } from "@kidlearn/db";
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
    expect(await production.subject.count()).toBe(0);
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

  it("uses the subjects and topics production already has, whatever their ids", async () => {
    await seedCurriculum(production);
    const topic = await production.topic.findFirstOrThrow();

    await push();

    expect(await production.topic.count()).toBe(1);
    expect(await production.subject.count()).toBe(1);
    expect(
      (await production.lesson.findUniqueOrThrow({ where: { id: lessonId } }))
        .topicId,
    ).toBe(topic.id);
  });

  it("does not send a draft", async () => {
    await prisma.story.updateMany({ data: { status: "draft" } });

    const { output } = await push();

    expect(output).toContain("story example-kind-crow");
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

  it("leaves the live version alone when it is a draft or deleted here", async () => {
    await prisma.lesson.update({
      where: { id: lessonId },
      data: { status: "draft" },
    });
    await prisma.story.deleteMany();

    const { output } = await push();

    expect(output).toContain("Nothing to send");
    expect(output).toContain("Only in production, left alone");
    expect(
      await production.lesson.findUnique({ where: { id: lessonId } }),
    ).toMatchObject({ status: "published" });
    expect(await production.story.count()).toBe(1);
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
    await production.story.create({
      data: {
        slug: "made-there",
        title: "Made there",
        theme: "Any",
        ...published,
      },
    });

    const { outcome, output } = await push();

    expect(outcome).toBe("nothing");
    expect(output).toContain("story made-there");
    expect(await production.story.count()).toBe(2);
  });
});

describe("a subject or topic renamed after it was pushed", () => {
  beforeEach(async () => {
    await push();
  });

  it("renames the same rows in production and sends nothing else", async () => {
    const before = await production.topic.findFirstOrThrow();
    await prisma.subject.updateMany({ data: { slug: "maths" } });
    await prisma.topic.updateMany({ data: { slug: "numbers" } });

    const { outcome, output } = await push();

    expect(outcome).toBe("applied");
    expect(output).toContain("2 changes to send");
    expect(output).toContain("badge");
    expect(
      await production.topic.findMany({ include: { subject: true } }),
    ).toMatchObject([
      {
        id: before.id,
        slug: "numbers",
        subject: { id: before.subjectId, slug: "maths" },
      },
    ]);
    expect((await push()).outcome).toBe("nothing");
  });

  it("follows a topic moved to another subject", async () => {
    const { id: subjectId } = await prisma.subject.create({
      data: {
        slug: "science",
        name: "Science",
        gradeLevels: ["CLASS_1"],
        ...published,
      },
    });
    await prisma.topic.updateMany({ data: { subjectId } });

    await push();

    expect(
      await production.topic.findMany({ include: { subject: true } }),
    ).toMatchObject([{ subject: { slug: "science" } }]);
    expect((await push()).outcome).toBe("nothing");
  });

  it("sends new lessons to a topic production made itself, under the new name", async () => {
    const topic = await production.topic.findFirstOrThrow();
    // The same topic, made separately in each database.
    await prisma.topic.updateMany({ data: { id: randomUUID() } });
    await prisma.subject.updateMany({ data: { slug: "maths" } });

    expect((await push()).outcome).toBe("applied");

    expect(await production.topic.findMany()).toMatchObject([{ id: topic.id }]);
  });

  it("skips the lessons, not the push, when another subject already has the new name", async () => {
    await prisma.subject.updateMany({ data: { slug: "maths" } });
    await production.subject.create({
      data: { slug: "maths", name: "Maths", gradeLevels: ["CLASS_1"] },
    });
    await prisma.story.updateMany({ data: { title: "A kinder crow" } });

    const { outcome, output } = await push();

    expect(outcome).toBe("applied");
    expect(output).toContain("its subject");
    expect(output).toContain("already has a different one at this address");
    expect((await production.story.findFirst())?.title).toBe("A kinder crow");
    expect(await production.subject.count()).toBe(2);
  });
});

describe("content that cannot be sent", () => {
  it("skips a lesson when a different one holds its address", async () => {
    await seedCurriculum(production);
    const topic = await production.topic.findFirstOrThrow();
    await production.lesson.create({
      data: {
        slug: "example-count-to-five",
        title: "Another",
        topicId: topic.id,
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

  it.each([
    ["keeps", "https://res.cloudinary.com/test-cloud/image/upload/v1/own.png"],
    ["goes without", null],
  ])(
    "sends a subject whose character is a development file, and production %s one",
    async (_, url) => {
      const local = await prisma.mediaAsset.create({
        data: { kind: "image", url: "/dev/mascot.png" },
      });
      await prisma.subject.updateMany({
        data: { mascotAssetId: local.id, name: "Renamed" },
      });
      if (url !== null) {
        await seedCurriculum(production);
        const own = await production.mediaAsset.create({
          data: { kind: "image", url },
        });
        await production.subject.updateMany({
          data: { mascotAssetId: own.id },
        });
      }

      const { output } = await push();

      expect(output).toContain("its character here is not on our Cloudinary");
      const subject = await production.subject.findFirstOrThrow({
        include: { mascotAsset: true },
      });
      expect(subject.name).toBe("Renamed");
      expect(subject.mascotAsset?.url ?? null).toBe(url);
      expect((await push()).outcome).toBe("nothing");
    },
  );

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
        quizId,
      },
    });
    await prisma.subject.updateMany({ data: { name: "Renamed" } });

    await expect(push()).rejects.toThrow();
    expect(await production.subject.count({ where: { name: "Renamed" } })).toBe(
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

/** What the push leaves behind on purpose, per model. A model or column not named here must arrive in production. */
const LEFT_BEHIND: Partial<
  Record<Prisma.ModelName, "everything" | readonly string[]>
> = {
  // A push clears `updatedBy`, so that a name there means a hand edit in production.
  Subject: ["createdAt", "updatedBy"],
  Topic: ["createdAt", "updatedBy"],
  Lesson: ["createdAt", "updatedBy"],
  Activity: ["createdAt"],
  Quiz: ["createdAt"],
  Story: ["createdAt"],
  // Production gives these rows ids of its own.
  MediaAsset: ["id", "createdAt"],
  SubjectTranslation: ["id"],
  TopicTranslation: ["id"],
  LessonTranslation: ["id"],
  ActivityTranslation: ["id"],
  QuizQuestionTranslation: ["id"],
  StoryTranslation: ["id"],
  StoryPage: ["id"],
  StoryPageTranslation: ["id"],
  // Never touched by a push: `document/content-authoring-playbook.md`.
  Badge: "everything",
  Character: "everything",
  Parent: "everything",
  AdminUser: "everything",
  ChildProfile: "everything",
  QuizServing: "everything",
  LessonProgress: "everything",
  QuizResponse: "everything",
  RewardLedger: "everything",
  ChildCharacter: "everything",
  Streak: "everything",
  SessionEvent: "everything",
  WeeklyReport: "everything",
  User: "everything",
  Session: "everything",
  Account: "everything",
  Verification: "everything",
};

type Row = Record<string, unknown>;

/** Gives every pushed column a value the schema would not fill in by itself, so one that is left behind shows. */
async function fillEveryColumn() {
  const asset = async (kind: "image" | "audio", name: string) => {
    const url = `https://res.cloudinary.com/test-cloud/${name}`;
    const data = { kind, url, language: "en" } as const;
    return (await prisma.mediaAsset.create({ data })).id;
  };

  await prisma.subject.updateMany({
    data: {
      sortOrder: 3,
      palette: { primary: "#E65100", secondary: "#FFCC80" },
      icon: "numbers",
      mascotAssetId: await asset("image", "mascot.png"),
    },
  });
  await prisma.topic.updateMany({ data: { sortOrder: 4 } });

  await prisma.lesson.updateMany({
    data: {
      sortOrder: 5,
      conceptsIntroduced: ["counting"],
      explainerSchemaVersion: 2,
    },
  });
  await prisma.lessonTranslation.updateMany({
    data: { introAudioAssetId: await asset("audio", "intro.mp3") },
  });
  const activity = await prisma.activity.findFirstOrThrow();
  await prisma.activity.updateMany({ data: { schemaVersion: 2 } });
  await prisma.activityTranslation.create({
    data: {
      activityId: activity.id,
      language: "en",
      promptAudioAssetId: await asset("audio", "prompt.mp3"),
    },
  });
  const question = await prisma.quizQuestion.findFirstOrThrow();
  await prisma.quizQuestion.updateMany({ data: { schemaVersion: 2 } });
  await prisma.quizQuestionTranslation.create({
    data: {
      questionId: question.id,
      language: "en",
      audioAssetId: await asset("audio", "question.mp3"),
    },
  });

  await prisma.storyTranslation.updateMany({
    data: {
      moral: "Be kind",
      titleAudioAssetId: await asset("audio", "title.mp3"),
      moralAudioAssetId: await asset("audio", "moral.mp3"),
    },
  });
  await prisma.storyPage.updateMany({
    data: { illustrationAssetId: await asset("image", "page.png") },
  });
  await prisma.storyPageTranslation.updateMany({
    data: {
      narrationAudioAssetId: await asset("audio", "page.mp3"),
      narrationTimings: [{ word: "crow", start: 0 }],
    },
  });
}

/** Every row of every pushed model, with the ids that differ between the databases swapped for what they stand for. */
async function readPushedModels(client: PrismaClient) {
  const assets = await client.mediaAsset.findMany();
  const pages = await client.storyPage.findMany();
  const standIns = new Map([
    ...assets.map((one) => [one.id, one.url] as const),
    ...pages.map((one) => [one.id, `${one.storyId}/${one.sortOrder}`] as const),
  ]);
  const swapId = (value: unknown) =>
    typeof value === "string" ? (standIns.get(value) ?? value) : value;

  const models = new Map<string, Row[]>();
  for (const { name } of pushedModels()) {
    const delegate = name.charAt(0).toLowerCase() + name.slice(1);
    // Cast: a model picked by name at runtime has no static type; every delegate has `findMany`.
    const { findMany } = client[delegate as "subject"] as unknown as {
      findMany: () => Promise<Row[]>;
    };
    const rows = await findMany();
    models.set(
      name,
      rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([column, value]) => [column, swapId(value)]),
        ),
      ),
    );
  }
  return models;
}

function pushedModels() {
  return Prisma.dmmf.datamodel.models.flatMap((model) => {
    // Cast: the schema metadata types a model's name as `string`.
    const left = LEFT_BEHIND[model.name as Prisma.ModelName] ?? [];
    if (left === "everything") return [];
    const columns = model.fields.filter(
      (field) => field.kind !== "object" && !left.includes(field.name),
    );
    return [{ name: model.name, columns }];
  });
}

describe("every content column in the schema", () => {
  // When this fails on a new column: carry it in `content-snapshot.ts` and `push-apply.ts` and fill it in
  // `fillEveryColumn`, or name it in `LEFT_BEHIND`.
  it("arrives in production", async () => {
    await fillEveryColumn();
    expect((await push()).outcome).toBe("applied");
    const here = await readPushedModels(prisma);
    const there = await readPushedModels(production);

    const unfilled: string[] = [];
    const missing: string[] = [];
    for (const { name, columns } of pushedModels()) {
      for (const column of columns) {
        const valuesIn = (models: Map<string, Row[]>) =>
          (models.get(name) ?? []).map((row) => row[column.name]);
        const sorted = (values: unknown[]) =>
          values.map((value) => JSON.stringify(value)).sort();
        const isFilled = valuesIn(here).some(
          (value) =>
            value !== null &&
            !isDeepStrictEqual(value, []) &&
            !isDeepStrictEqual(value, column.default),
        );

        if (!isFilled) unfilled.push(`${name}.${column.name}`);
        else if (
          !isDeepStrictEqual(sorted(valuesIn(here)), sorted(valuesIn(there)))
        )
          missing.push(`${name}.${column.name}`);
      }
    }

    expect({ unfilled, missing }).toEqual({ unfilled: [], missing: [] });
  });
});
