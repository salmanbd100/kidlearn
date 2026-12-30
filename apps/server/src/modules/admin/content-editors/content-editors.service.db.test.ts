import { describe, expect, it } from "vitest";
import { prisma } from "../../../config/prisma.js";
import { createCurriculum } from "../../../shared/testing/factories.js";
import { createBadge, getQuiz } from "./content-editors.service.js";

describe("getQuiz against Postgres", () => {
  it("names the classes of the lesson that uses the quiz", async () => {
    const quiz = await prisma.quiz.create({ data: { title: "Plants" } });
    await createCurriculum("draft", {
      lesson: { quizId: quiz.id, gradeLevels: ["CLASS_2", "CLASS_3"] },
    });

    expect((await getQuiz(quiz.id)).gradeLevels).toEqual([
      "CLASS_2",
      "CLASS_3",
    ]);
  });

  it("names none for a quiz no lesson uses yet", async () => {
    const quiz = await prisma.quiz.create({ data: { title: "Plants" } });

    expect((await getQuiz(quiz.id)).gradeLevels).toEqual([]);
  });
});

it("says a badge's picture is gone when it was deleted before saving", async () => {
  const error = await createBadge({
    slug: "three-days",
    name: "Three days",
    ruleType: "streak_days",
    rule: { days: 3 },
    iconAssetId: crypto.randomUUID(),
  }).catch((caught: unknown) => caught);

  expect(error).toMatchObject({
    statusCode: 409,
    details: { code: "LINK_NOT_FOUND" },
  });
});
