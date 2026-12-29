import { describe, expect, it } from "vitest";
import {
  exampleLesson,
  exampleStory,
} from "../../shared/testing/content-drafts.js";
import { checkDraft } from "./draft-schema.js";

function problemsOf(value: unknown): string[] {
  const checked = checkDraft(value);
  return checked.ok ? [] : checked.problems;
}

describe("checkDraft", () => {
  it("accepts both examples the create-content skill teaches from", () => {
    expect(problemsOf(exampleLesson())).toEqual([]);
    expect(problemsOf(exampleStory())).toEqual([]);
  });

  it("names a file that is neither a lesson nor a story", () => {
    expect(problemsOf({ kind: "badge" })).toEqual([
      'kind: must be "lesson" or "story"',
    ]);
    expect(problemsOf(null)).toHaveLength(1);
  });

  it("lists every problem at once, each with where it is", () => {
    const lesson = exampleLesson();
    const problems = problemsOf({
      ...lesson,
      slug: "Count 1 To 5",
      translations: { en: lesson.translations.en },
      quiz: lesson.quiz.map((question, index) =>
        index === 1 ? { ...question, hints: undefined } : question,
      ),
    });

    expect(problems).toEqual([
      expect.stringMatching(/^slug: /),
      expect.stringMatching(/^translations\.bn: /),
      expect.stringMatching(/^quiz\.1\.hints: /),
    ]);
  });

  it("holds card length to the class, not to the stored limit", () => {
    const lesson = exampleLesson();
    const [first, ...rest] = lesson.explainer.cards;
    if (first === undefined) throw new Error("the example has cards");
    const body = { ...first.body, en: "word ".repeat(21).trim() };

    expect(
      problemsOf({
        ...lesson,
        explainer: {
          ...lesson.explainer,
          cards: [{ ...first, body }, ...rest],
        },
      }),
    ).toEqual(["explainer.cards.0.body.en: 21 words, CLASS_1 allows 20"]);
  });

  it("refuses a pool too small to serve from, or short of a tier", () => {
    const lesson = exampleLesson();

    expect(
      problemsOf({
        ...lesson,
        quiz: lesson.quiz.filter((question) => question.difficulty !== "hard"),
      }),
    ).toEqual([
      "quiz: CLASS_1 takes 8 to 12 questions, found 6",
      "quiz: CLASS_1 needs at least 2 hard questions, found 0",
    ]);
  });

  it("holds a lesson for several classes to the youngest one's rules", () => {
    const lesson = exampleLesson();

    expect(
      problemsOf({ ...lesson, gradeLevels: ["CLASS_5", "CLASS_1"] }),
    ).toEqual([]);
    expect(problemsOf({ ...lesson, gradeLevels: ["CLASS_5"] })).toContain(
      "quiz: CLASS_5 takes 12 questions, found 8",
    );
  });

  it("refuses a story shorter than six pages", () => {
    const story = exampleStory();

    expect(
      problemsOf({ ...story, pages: story.pages.slice(0, 5) }),
    ).toHaveLength(1);
  });

  it("takes a story without a quiz, and refuses one that is too short", () => {
    const { quiz = [], ...story } = exampleStory();

    expect(problemsOf(story)).toEqual([]);
    expect(problemsOf({ ...story, quiz: quiz.slice(0, 2) })).toEqual([
      "quiz: a story quiz has 3 to 5 questions",
    ]);
  });
});
