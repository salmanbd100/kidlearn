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

  describe("pictures", () => {
    const lesson = exampleLesson();
    const text = (en: string, bn = en) => ({ en, bn });
    const options = [
      { id: "a", text: text("🚪 Door", "🚪 দরজা") },
      { id: "b", text: text("🥚 Egg", "🥚 ডিম") },
      { id: "c", text: text("Carrom board", "ক্যারম বোর্ড") },
    ];
    const withQuestion = (change: object) => ({
      ...lesson,
      quiz: [
        {
          schemaVersion: 1,
          type: "mcq",
          difficulty: "easy",
          prompt: text("Which one is a square?"),
          options,
          correctOptionId: "c",
          hints: [text("Count the sides.")],
          ...change,
        },
        ...lesson.quiz.slice(1),
      ],
    });

    it("refuses a lesson with nothing to show on its tile", () => {
      const words = lesson.explainer.cards.map(({ id, title }) => ({
        id,
        title,
        layout: "example",
        body: text("Read this.", "এটি পড়ো।"),
      }));
      const withCards = (cards: object[]) => ({
        ...lesson,
        explainer: { schemaVersion: 1, cards },
      });
      const [first, ...rest] = words;

      expect(problemsOf(withCards(words))).toEqual([
        expect.stringContaining("tile would be blank"),
      ]);
      expect(
        problemsOf(withCards([{ ...first, emoji: "🇧🇩" }, ...rest])),
      ).toEqual([]);
    });

    it("refuses one card with no picture among cards that have one", () => {
      expect(problemsOf(withQuestion({}))).toEqual([
        expect.stringContaining(
          'quiz.0.options: no picture on "Carrom board" (en)',
        ),
        expect.stringContaining("(bn)"),
      ]);
    });

    it("takes a drawn picture beside emoji, and a set of words alone", () => {
      const [door, egg, carrom] = options;
      const image = {
        kind: "image",
        url: "https://example.com/carrom.png",
        alt: text("A square board"),
      };
      expect(
        problemsOf(
          withQuestion({ options: [door, egg, { ...carrom, image }] }),
        ),
      ).toEqual([]);
      expect(
        problemsOf(
          withQuestion({
            options: ["Oval", "Star", "Square"].map((name, index) => ({
              id: "abc".charAt(index),
              text: text(name),
            })),
          }),
        ),
      ).toEqual([]);
    });

    it("takes a marked question, and refuses marks a child would see as stars", () => {
      const words = ["Oval", "Star", "Square"].map((name, index) => ({
        id: "abc".charAt(index),
        text: text(name),
      }));
      const ask = (prompt: object, options: object[] = words) =>
        problemsOf(withQuestion({ prompt, options }));

      expect(ask(text("Which is *square*?"))).toEqual([]);
      expect(ask(text("Which is *square*?", "কোনটি বর্গ?"))).toEqual([
        expect.stringContaining("mark the same words"),
      ]);
      expect(ask(text("Which is *square?"))).toEqual([
        expect.stringContaining("not closed"),
      ]);
      expect(
        ask(text("Which is square?"), [
          { id: "a", text: text("*Oval*") },
          ...words.slice(1),
        ]),
      ).toContain(
        "quiz.0.options.0.text.en: *marks* are not drawn here — take the stars out",
      );
    });

    const withBody = (en: string, bn = en) => {
      const [first, ...rest] = lesson.explainer.cards;
      const { diagram: _diagram, ...card } = first ?? {};
      return {
        ...lesson,
        explainer: {
          ...lesson.explainer,
          cards: [{ ...card, layout: "example", body: text(en, bn) }, ...rest],
        },
      };
    };

    it("takes a card that lists one picture for each thing", () => {
      expect(problemsOf(withBody("🐦 Bird: nest. 🐝 Bee: hive."))).toEqual([]);
    });

    it("refuses a card whose emoji would be as small as a letter", () => {
      expect(problemsOf(withBody("The 🐦 bird sits in a tree."))).toEqual([
        expect.stringContaining("explainer.cards.0.body.en: an emoji inside"),
        expect.stringContaining("explainer.cards.0.body.bn: an emoji inside"),
      ]);
      expect(
        problemsOf(withBody("🐦 Bird: nest. Star: Starfish.")),
      ).toContainEqual(expect.stringContaining('no picture on "Star"'));
    });

    it("refuses a sum drawn differently in the two languages", () => {
      const words = ["4", "3", "5"].map((name, index) => ({
        id: "abc".charAt(index),
        text: text(name),
      }));
      expect(
        problemsOf(
          withQuestion({
            options: words,
            prompt: text(
              "How many now: 🐦🐦 + 🐦🐦🐦?",
              "এখন কয়টি: 🐦🐦 + 🐦🐦?",
            ),
          }),
        ),
      ).toEqual(["quiz.0.prompt: the emoji differ between English and Bangla"]);
    });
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
