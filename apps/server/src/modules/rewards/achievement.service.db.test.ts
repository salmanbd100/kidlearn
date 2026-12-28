import type { ChildProfile, GradeLevel } from "@kidlearn/db";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  createChild,
  createCurriculum,
  createParent,
} from "../../shared/testing/factories.js";
import { findNewlyEarnedBadges } from "./achievement.service.js";

// "Every lesson in the child's class" (FR-GAM-04) rests on the `gradeLevels has` filter reaching the lesson, its topic
// and its subject; a stubbed query would return whatever the test told it to.

const ALL_CLASSES: GradeLevel[] = [
  "CLASS_1",
  "CLASS_2",
  "CLASS_3",
  "CLASS_4",
  "CLASS_5",
];

let parentId: string;
let child: ChildProfile;

beforeEach(async () => {
  parentId = (await createParent()).id;
  child = await createChild(parentId, { gradeLevel: "CLASS_1" });
});

async function createSubjectBadge(slug: string, subjectSlug: string) {
  await prisma.badge.create({
    data: {
      slug,
      name: slug,
      ruleType: "lessons_completed_in_subject",
      rule: { subjectSlug, count: "all" },
      status: "published",
    },
  });
}

async function completeLesson(childId: string, lessonId: string) {
  await prisma.lessonProgress.create({
    data: { childId, lessonId, completedAt: new Date() },
  });
}

async function earnedSlugs(who: ChildProfile): Promise<string[]> {
  return (await findNewlyEarnedBadges(prisma, who, 0)).map(({ slug }) => slug);
}

/** A subject taught in every class, with two Class 1 lessons (in different topics) and one Class 3 lesson. */
async function createBangla() {
  const first = await createCurriculum("published", {
    subject: { slug: "bangla", gradeLevels: ALL_CLASSES },
    topic: { gradeLevels: ALL_CLASSES },
  });
  const secondTopic = await prisma.topic.create({
    data: {
      subjectId: first.subject.id,
      slug: "bangla-words",
      name: "Words",
      gradeLevels: ALL_CLASSES,
      status: "published",
    },
  });
  const lesson = (slug: string, gradeLevels: GradeLevel[]) =>
    prisma.lesson.create({
      data: {
        topicId: secondTopic.id,
        worldId: first.world.id,
        slug,
        title: slug,
        gradeLevels,
        status: "published",
      },
    });

  return {
    classOne: [first.lesson, await lesson("class-one-words", ["CLASS_1"])],
    classThree: await lesson("class-three-words", ["CLASS_3"]),
  };
}

describe("subject badges against Postgres", () => {
  it("earns Bangla Reader on the last Bangla lesson in the child's class", async () => {
    const { classOne } = await createBangla();
    await createSubjectBadge("bangla-reader", "bangla");

    await completeLesson(child.id, classOne[0].id);
    expect(await earnedSlugs(child)).toEqual([]);

    // The Class 3 lesson is still unfinished, and is not this child's to finish.
    await completeLesson(child.id, classOne[1].id);
    expect(await earnedSlugs(child)).toEqual(["bangla-reader"]);
  });

  it("does not count another class's lesson toward the badge", async () => {
    const { classOne, classThree } = await createBangla();
    await createSubjectBadge("bangla-reader", "bangla");

    await completeLesson(child.id, classOne[0].id);
    await completeLesson(child.id, classThree.id);

    expect(await earnedSlugs(child)).toEqual([]);
  });

  it("measures each child against their own class", async () => {
    const { classThree } = await createBangla();
    await createSubjectBadge("bangla-reader", "bangla");
    const older = await createChild(parentId, { gradeLevel: "CLASS_3" });

    await completeLesson(older.id, classThree.id);

    expect(await earnedSlugs(older)).toEqual(["bangla-reader"]);
    expect(await earnedSlugs(child)).toEqual([]);
  });

  it("never awards Science Star to a child with no visible Science lessons", async () => {
    await createCurriculum("published", {
      subject: { slug: "science", gradeLevels: ["CLASS_3"] },
      topic: { gradeLevels: ["CLASS_3"] },
      lesson: { gradeLevels: ["CLASS_3"] },
    });
    const { classOne } = await createBangla();
    await createSubjectBadge("science-star", "science");

    await completeLesson(child.id, classOne[0].id);

    expect(await earnedSlugs(child)).toEqual([]);
  });

  it("ignores a draft lesson, which the child cannot open", async () => {
    const { classOne } = await createBangla();
    await createSubjectBadge("bangla-reader", "bangla");
    await prisma.lesson.update({
      where: { id: classOne[1].id },
      data: { status: "draft" },
    });

    await completeLesson(child.id, classOne[0].id);

    expect(await earnedSlugs(child)).toEqual(["bangla-reader"]);
  });
});
