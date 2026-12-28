import { type Language, Prisma } from "@kidlearn/db";
import type { PerLanguage } from "./content-snapshot.js";
import type { Change, PushPlan } from "./push-plan.js";

type Tx = Prisma.TransactionClient;

const PUBLISHED = { status: "published", updatedBy: null } as const;

function entriesOf<T>(values: PerLanguage<T>): [Language, T][] {
  // Cast: `Object.entries` widens the keys of a `Record<Language, …>` to `string`.
  return Object.entries(values) as [Language, T][];
}

// Casts: JSONB read from one database goes back into another unchanged; Prisma types the two directions apart.
const json = (value: Prisma.JsonValue) => value as Prisma.InputJsonValue;
const nullableJson = (value: Prisma.JsonValue) =>
  value === null ? Prisma.DbNull : json(value);

/** Writes the whole plan. The caller owns the transaction, so it is all of it or none. */
export async function applyPlan(plan: PushPlan, tx: Tx): Promise<void> {
  if (plan.media.length > 0) {
    await tx.mediaAsset.createMany({ data: plan.media });
  }
  const assets = await tx.mediaAsset.findMany({
    select: { id: true, url: true },
    orderBy: { createdAt: "desc" },
  });
  const assetIds = new Map(assets.map((asset) => [asset.url, asset.id]));
  const assetId = (url: string | null | undefined): string | null => {
    if (url === null || url === undefined) return null;
    const id = assetIds.get(url);
    if (id === undefined) throw new Error(`No media row for ${url}`);
    return id;
  };

  await writeWorlds(plan, tx, assetId);
  await writeSubjectsAndTopics(plan, tx);
  await writeActivities(plan, tx, assetId);
  for (const quiz of plan.quizzes) await writeQuiz(quiz, tx, assetId);
  await writeLessons(plan, tx, assetId);
  await writeStories(plan, tx, assetId);
  await archive(plan, tx);
}

type AssetIdOf = (url: string | null | undefined) => string | null;

async function writeWorlds(plan: PushPlan, tx: Tx, assetId: AssetIdOf) {
  for (const { id, isNew, fields, updatedAt } of plan.worlds) {
    const data = {
      ...PUBLISHED,
      updatedAt,
      name: fields.name,
      palette: json(fields.palette),
      mascotAssetId: assetId(fields.mascot),
    };
    if (isNew)
      await tx.world.create({ data: { ...data, id, slug: fields.slug } });
    else await tx.world.update({ where: { id }, data });

    await tx.worldTranslation.deleteMany({ where: { worldId: id } });
    await tx.worldTranslation.createMany({
      data: entriesOf(fields.translations).map(([language, name]) => ({
        worldId: id,
        language,
        name,
      })),
    });
  }
}

async function writeSubjectsAndTopics(plan: PushPlan, tx: Tx) {
  const shared = ({
    fields,
    updatedAt,
  }: PushPlan["subjects"][number] | PushPlan["topics"][number]) => ({
    ...PUBLISHED,
    updatedAt,
    name: fields.name,
    sortOrder: fields.sortOrder,
    gradeLevels: fields.gradeLevels,
  });

  for (const subject of plan.subjects) {
    const { id, isNew, fields } = subject;
    const data = shared(subject);
    if (isNew)
      await tx.subject.create({ data: { ...data, id, slug: fields.slug } });
    else await tx.subject.update({ where: { id }, data });

    await tx.subjectTranslation.deleteMany({ where: { subjectId: id } });
    await tx.subjectTranslation.createMany({
      data: entriesOf(fields.translations).map(([language, name]) => ({
        subjectId: id,
        language,
        name,
      })),
    });
  }

  for (const topic of plan.topics) {
    const { id, isNew, fields } = topic;
    const data = shared(topic);
    if (isNew) {
      const { id: subjectId } = await tx.subject.findUniqueOrThrow({
        where: { slug: fields.subject },
        select: { id: true },
      });
      await tx.topic.create({
        data: { ...data, id, slug: fields.slug, subjectId },
      });
    } else {
      await tx.topic.update({ where: { id }, data });
    }

    await tx.topicTranslation.deleteMany({ where: { topicId: id } });
    await tx.topicTranslation.createMany({
      data: entriesOf(fields.translations).map(([language, name]) => ({
        topicId: id,
        language,
        name,
      })),
    });
  }
}

async function writeActivities(plan: PushPlan, tx: Tx, assetId: AssetIdOf) {
  for (const { id, fields, updatedAt } of plan.activities) {
    const data = {
      status: "published",
      updatedAt,
      type: fields.type,
      definition: json(fields.definition),
      schemaVersion: fields.schemaVersion,
    } as const;
    await tx.activity.upsert({
      where: { id },
      create: { ...data, id },
      update: data,
    });

    await tx.activityTranslation.deleteMany({ where: { activityId: id } });
    await tx.activityTranslation.createMany({
      data: entriesOf(fields.promptAudio).map(([language, url]) => ({
        activityId: id,
        language,
        promptAudioAssetId: assetId(url),
      })),
    });
  }
}

/** Questions keep their rows: children's answers point at them, and the foreign key refuses to lose one. */
async function writeQuiz(
  { id, fields, updatedAt }: Change<PushPlan["quizzes"][number]["fields"]>,
  tx: Tx,
  assetId: AssetIdOf,
) {
  const data = { status: "published", title: fields.title, updatedAt } as const;
  await tx.quiz.upsert({
    where: { id },
    create: { ...data, id },
    update: data,
  });

  await tx.quizQuestion.deleteMany({
    where: { quizId: id, id: { notIn: fields.questions.map((one) => one.id) } },
  });
  // Out of the way first: `(quizId, sortOrder)` is unique, and rows may swap places.
  const staying = await tx.quizQuestion.findMany({
    where: { quizId: id },
    select: { id: true },
  });
  for (const [index, question] of staying.entries()) {
    await tx.quizQuestion.update({
      where: { id: question.id },
      data: { sortOrder: -1 - index },
    });
  }

  for (const [sortOrder, question] of fields.questions.entries()) {
    const row = {
      quizId: id,
      format: question.format,
      definition: json(question.definition),
      schemaVersion: question.schemaVersion,
      sortOrder,
    };
    await tx.quizQuestion.upsert({
      where: { id: question.id },
      create: { ...row, id: question.id },
      update: row,
    });
    await tx.quizQuestionTranslation.deleteMany({
      where: { questionId: question.id },
    });
    await tx.quizQuestionTranslation.createMany({
      data: entriesOf(question.audio).map(([language, url]) => ({
        questionId: question.id,
        language,
        audioAssetId: assetId(url),
      })),
    });
  }
}

async function writeLessons(plan: PushPlan, tx: Tx, assetId: AssetIdOf) {
  // `quizId` is unique, so two lessons that swapped quizzes must both let go before either takes hold.
  await tx.lesson.updateMany({
    where: { id: { in: plan.lessons.map((lesson) => lesson.id) } },
    data: { quizId: null },
  });

  for (const { id, fields, updatedAt } of plan.lessons) {
    const [subjectSlug, topicSlug] = fields.topic.split("/");
    const topic = await tx.topic.findFirstOrThrow({
      where: { slug: topicSlug, subject: { slug: subjectSlug } },
      select: { id: true },
    });
    const world = await tx.world.findUniqueOrThrow({
      where: { slug: fields.world },
      select: { id: true },
    });
    const data = {
      ...PUBLISHED,
      updatedAt,
      topicId: topic.id,
      worldId: world.id,
      slug: fields.slug,
      title: fields.title,
      sortOrder: fields.sortOrder,
      gradeLevels: fields.gradeLevels,
      activityId: fields.activityId,
      quizId: fields.quizId,
      conceptsIntroduced: fields.conceptsIntroduced,
      explainer: nullableJson(fields.explainer),
      explainerSchemaVersion: fields.explainerSchemaVersion,
    };
    await tx.lesson.upsert({
      where: { id },
      create: { ...data, id },
      update: data,
    });

    await tx.lessonTranslation.deleteMany({ where: { lessonId: id } });
    await tx.lessonTranslation.createMany({
      data: entriesOf(fields.translations).map(([language, text]) => ({
        lessonId: id,
        language,
        title: text.title,
        introScript: text.introScript,
        introAudioAssetId: assetId(text.introAudio),
      })),
    });
  }
}

async function writeStories(plan: PushPlan, tx: Tx, assetId: AssetIdOf) {
  for (const { id, fields, updatedAt } of plan.stories) {
    const world = await tx.world.findUniqueOrThrow({
      where: { slug: fields.world },
      select: { id: true },
    });
    const data = {
      status: "published",
      updatedAt,
      slug: fields.slug,
      title: fields.title,
      theme: fields.theme,
      worldId: world.id,
      gradeLevels: fields.gradeLevels,
      coverAssetId: assetId(fields.cover),
    } as const;
    await tx.story.upsert({
      where: { id },
      create: { ...data, id },
      update: data,
    });

    await tx.storyTranslation.deleteMany({ where: { storyId: id } });
    await tx.storyTranslation.createMany({
      data: entriesOf(fields.translations).map(([language, text]) => ({
        storyId: id,
        language,
        title: text.title,
        moral: text.moral,
        titleAudioAssetId: assetId(text.titleAudio),
        moralAudioAssetId: assetId(text.moralAudio),
      })),
    });

    // Nothing a child does points at a page, so pages can be replaced outright.
    await tx.storyPage.deleteMany({ where: { storyId: id } });
    for (const [index, page] of fields.pages.entries()) {
      await tx.storyPage.create({
        data: {
          storyId: id,
          sortOrder: index + 1,
          illustrationAssetId: assetId(page.picture),
          translations: {
            create: entriesOf(page.translations).map(([language, one]) => ({
              language,
              text: one.text,
              narrationAudioAssetId: assetId(one.audio),
              narrationTimings: nullableJson(one.timings),
            })),
          },
        },
      });
    }
  }
}

async function archive({ archive: rows }: PushPlan, tx: Tx) {
  const where = (targets: readonly { id: string }[]) => ({
    id: { in: targets.map((target) => target.id) },
  });
  const data = { status: "archived", updatedBy: null } as const;
  await tx.world.updateMany({ where: where(rows.worlds), data });
  await tx.subject.updateMany({ where: where(rows.subjects), data });
  await tx.topic.updateMany({ where: where(rows.topics), data });
  await tx.lesson.updateMany({ where: where(rows.lessons), data });
  await tx.story.updateMany({
    where: where(rows.stories),
    data: { status: "archived" },
  });
}
