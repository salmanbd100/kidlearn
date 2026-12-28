import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  invalidDragAnswerMissingBlank,
  invalidDragAnswerTwoBlanks,
  invalidMatchPairReusedLeftId,
  invalidMatchPairUnknownRightId,
  invalidMatchPairUnpairedLeftOption,
  invalidMcqBadCorrectId,
  invalidMcqMissingBanglaPrompt,
  invalidMcqTooFewOptions,
  invalidMcqWrongVersion,
  invalidPictureSelectBadCorrectId,
  invalidPictureSelectMissingImage,
  invalidQuizUnknownType,
  validDragAnswer,
  validMatchPair,
  validMcq,
  validMcqWithHints,
  validMcqWithoutAudio,
  validPictureSelect,
} from "../__fixtures__/quiz.js";
import { hintRevealsAnswer } from "../refinements.js";
import { parseQuizQuestion, safeParseQuizQuestion } from "./parse.js";
import {
  DragAnswerQuestionSchema,
  MatchPairQuestionSchema,
  McqQuestionSchema,
  PictureSelectQuestionSchema,
  QUIZ_HINT_MAX_CHARS,
  QUIZ_QUESTION_TYPES,
} from "./schemas.js";

/** One valid fixture per union member — the coverage test below depends on that. */
const VALID_QUIZ_FIXTURES = [
  ["mcq", validMcq],
  ["match_pair", validMatchPair],
  ["drag_answer", validDragAnswer],
  ["picture_select", validPictureSelect],
] as const;

describe("McqQuestionSchema", () => {
  it("parses a valid multiple-choice question", () => {
    expect(McqQuestionSchema.parse(validMcq)).toEqual(validMcq);
  });

  it("parses a question with no prompt audio (FR-QUIZ-05)", () => {
    expect(McqQuestionSchema.parse(validMcqWithoutAudio)).toEqual(
      validMcqWithoutAudio,
    );
  });

  it("still rejects prompt audio that is missing a locale", () => {
    const { bn: _bn, ...enOnly } = validMcq.promptAudio ?? {};
    expect(
      McqQuestionSchema.safeParse({ ...validMcq, promptAudio: enOnly }).success,
    ).toBe(false);
  });

  it("rejects a correctOptionId that is not among the options", () => {
    expect(McqQuestionSchema.safeParse(invalidMcqBadCorrectId).success).toBe(
      false,
    );
  });

  it("rejects fewer than three options", () => {
    expect(McqQuestionSchema.safeParse(invalidMcqTooFewOptions).success).toBe(
      false,
    );
  });

  it("rejects more than four options", () => {
    const result = McqQuestionSchema.safeParse({
      ...validMcq,
      options: [
        ...validMcq.options,
        { id: "grass", text: { en: "Grass", bn: "ঘাস" } },
        { id: "cloud", text: { en: "Cloud", bn: "মেঘ" } },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a prompt missing the bn locale", () => {
    expect(
      McqQuestionSchema.safeParse(invalidMcqMissingBanglaPrompt).success,
    ).toBe(false);
  });

  it("rejects an option with neither text nor image", () => {
    const result = McqQuestionSchema.safeParse({
      ...validMcq,
      options: [{ id: "apple" }, validMcq.options[1], validMcq.options[2]],
    });
    expect(result.success).toBe(false);
  });

  it("rejects duplicate option ids", () => {
    const result = McqQuestionSchema.safeParse({
      ...validMcq,
      options: [validMcq.options[0], validMcq.options[0], validMcq.options[2]],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a schemaVersion other than 1", () => {
    expect(McqQuestionSchema.safeParse(invalidMcqWrongVersion).success).toBe(
      false,
    );
  });

  it("rejects an unknown top-level key instead of stripping it", () => {
    const result = McqQuestionSchema.safeParse({
      ...validMcq,
      explanation: { en: "Apples are red", bn: "আপেল লাল" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown key on an option", () => {
    const result = McqQuestionSchema.safeParse({
      ...validMcq,
      options: [
        { ...validMcq.options[0], isCorrect: true },
        validMcq.options[1],
        validMcq.options[2],
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("MatchPairQuestionSchema", () => {
  it("parses a valid match-pair question", () => {
    expect(MatchPairQuestionSchema.parse(validMatchPair)).toEqual(
      validMatchPair,
    );
  });

  it("rejects a pair referencing an unknown right-column id", () => {
    expect(
      MatchPairQuestionSchema.safeParse(invalidMatchPairUnknownRightId).success,
    ).toBe(false);
  });

  it("rejects reusing the same left-column id in two pairs", () => {
    expect(
      MatchPairQuestionSchema.safeParse(invalidMatchPairReusedLeftId).success,
    ).toBe(false);
  });

  it("rejects a left-column option that appears in no correct pair", () => {
    const result = MatchPairQuestionSchema.safeParse(
      invalidMatchPairUnpairedLeftOption,
    );
    expect(result.success).toBe(false);
    expect(
      result.success ? [] : result.error.issues.map((issue) => issue.message),
    ).toContainEqual(expect.stringContaining('"cat" has no pair'));
  });

  it("rejects a column entry with neither text nor image", () => {
    const result = MatchPairQuestionSchema.safeParse({
      ...validMatchPair,
      leftColumn: [{ id: "dog" }, validMatchPair.leftColumn[1]],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a schemaVersion other than 1", () => {
    const result = MatchPairQuestionSchema.safeParse({
      ...validMatchPair,
      schemaVersion: 2,
    });
    expect(result.success).toBe(false);
  });

  it("accepts six entries per column, matching the match activity", () => {
    const filler = (id: string) => ({ id, text: { en: id, bn: id } });
    const result = MatchPairQuestionSchema.safeParse({
      ...validMatchPair,
      leftColumn: [
        ...validMatchPair.leftColumn,
        filler("cow"),
        filler("duck"),
        filler("goat"),
        filler("hen"),
      ],
      rightColumn: [
        ...validMatchPair.rightColumn,
        filler("moo"),
        filler("quack"),
        filler("bleat"),
        filler("cluck"),
      ],
      // All six pairs, not just the original two: every left-column entry needs
      // somewhere correct to go.
      correctPairs: [
        ...validMatchPair.correctPairs,
        { leftId: "cow", rightId: "moo" },
        { leftId: "duck", rightId: "quack" },
        { leftId: "goat", rightId: "bleat" },
        { leftId: "hen", rightId: "cluck" },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects seven entries in a column", () => {
    const filler = (id: string) => ({ id, text: { en: id, bn: id } });
    const result = MatchPairQuestionSchema.safeParse({
      ...validMatchPair,
      leftColumn: [
        ...validMatchPair.leftColumn,
        filler("cow"),
        filler("duck"),
        filler("goat"),
        filler("hen"),
        filler("pig"),
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe("DragAnswerQuestionSchema", () => {
  it("parses a valid drag-answer question", () => {
    expect(DragAnswerQuestionSchema.parse(validDragAnswer)).toEqual(
      validDragAnswer,
    );
  });

  it("rejects a sentence with no {blank} token in one locale", () => {
    expect(
      DragAnswerQuestionSchema.safeParse(invalidDragAnswerMissingBlank).success,
    ).toBe(false);
  });

  it("rejects a sentence with two {blank} tokens", () => {
    expect(
      DragAnswerQuestionSchema.safeParse(invalidDragAnswerTwoBlanks).success,
    ).toBe(false);
  });

  it("rejects a correctOptionId that is not among the options", () => {
    const result = DragAnswerQuestionSchema.safeParse({
      ...validDragAnswer,
      correctOptionId: "purple",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a schemaVersion other than 1", () => {
    const result = DragAnswerQuestionSchema.safeParse({
      ...validDragAnswer,
      schemaVersion: 2,
    });
    expect(result.success).toBe(false);
  });
});

describe("PictureSelectQuestionSchema", () => {
  it("parses a valid picture-select question", () => {
    expect(PictureSelectQuestionSchema.parse(validPictureSelect)).toEqual(
      validPictureSelect,
    );
  });

  it("rejects an option without an image", () => {
    expect(
      PictureSelectQuestionSchema.safeParse(invalidPictureSelectMissingImage)
        .success,
    ).toBe(false);
  });

  it("rejects a correctOptionId that is not among the options", () => {
    expect(
      PictureSelectQuestionSchema.safeParse(invalidPictureSelectBadCorrectId)
        .success,
    ).toBe(false);
  });

  it("rejects an option image that is not an image asset", () => {
    const result = PictureSelectQuestionSchema.safeParse({
      ...validPictureSelect,
      options: [
        {
          id: "triangle",
          image: {
            kind: "audio",
            url: "https://cdn.kidlearn.test/images/triangle.png",
          },
        },
        validPictureSelect.options[1],
        validPictureSelect.options[2],
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a schemaVersion other than 1", () => {
    const result = PictureSelectQuestionSchema.safeParse({
      ...validPictureSelect,
      schemaVersion: 2,
    });
    expect(result.success).toBe(false);
  });
});

describe("parseQuizQuestion", () => {
  it.each(VALID_QUIZ_FIXTURES)(
    "parses a valid %s question through the union",
    (_type, fixture) => {
      expect(parseQuizQuestion(fixture)).toEqual(fixture);
    },
  );

  it("lists every type the union accepts in QUIZ_QUESTION_TYPES", () => {
    const acceptedTypes = VALID_QUIZ_FIXTURES.map(
      ([, fixture]) => parseQuizQuestion(fixture).type,
    );
    expect([...QUIZ_QUESTION_TYPES].sort()).toEqual(acceptedTypes.sort());
  });

  it("narrows the parsed value on the type discriminant", () => {
    const question = parseQuizQuestion(validDragAnswer);
    if (question.type !== "drag_answer") {
      throw new Error("expected a drag_answer question");
    }
    expect(question.sentence.en).toContain("{blank}");
  });

  it("throws ZodError for an unknown question type", () => {
    expect(() => parseQuizQuestion(invalidQuizUnknownType)).toThrow(ZodError);
  });

  it("throws ZodError for a null payload", () => {
    expect(() => parseQuizQuestion(null)).toThrow(ZodError);
  });

  it("returns issues instead of throwing when safe-parsing invalid input", () => {
    const result = safeParseQuizQuestion(invalidMcqBadCorrectId);
    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error("expected the parse to fail");
    }
    expect(result.error.issues.length).toBeGreaterThan(0);
  });

  it("succeeds when safe-parsing valid input", () => {
    expect(safeParseQuizQuestion(validMcq).success).toBe(true);
  });
});

describe("difficulty and hints (spec 48)", () => {
  it("parses every stored payload written without the fields", () => {
    for (const [, fixture] of VALID_QUIZ_FIXTURES) {
      expect(safeParseQuizQuestion(fixture).success).toBe(true);
    }
  });

  it("parses a question with a difficulty and two hints", () => {
    const parsed = McqQuestionSchema.parse(validMcqWithHints);
    expect(parsed.difficulty).toBe("easy");
    expect(parsed.hints).toHaveLength(2);
  });

  it("parses the fields on every format", () => {
    const hints = [{ en: "Think about it.", bn: "একটু ভাবো।" }];
    for (const [, fixture] of VALID_QUIZ_FIXTURES) {
      expect(
        safeParseQuizQuestion({ ...fixture, difficulty: "hard", hints })
          .success,
      ).toBe(true);
    }
  });

  it("rejects a difficulty outside the enum", () => {
    expect(
      safeParseQuizQuestion({ ...validMcqWithHints, difficulty: "tricky" })
        .success,
    ).toBe(false);
  });

  it("rejects three hints and an empty hint list", () => {
    const hint = { en: "Look closely.", bn: "ভালো করে দেখো।" };
    expect(
      safeParseQuizQuestion({ ...validMcq, hints: [hint, hint, hint] }).success,
    ).toBe(false);
    expect(safeParseQuizQuestion({ ...validMcq, hints: [] }).success).toBe(
      false,
    );
  });

  it("rejects a hint missing a locale or longer than the cap", () => {
    expect(
      safeParseQuizQuestion({ ...validMcq, hints: [{ en: "Look." }] }).success,
    ).toBe(false);
    expect(
      safeParseQuizQuestion({
        ...validMcq,
        hints: [{ en: "x".repeat(QUIZ_HINT_MAX_CHARS + 1), bn: "দেখো।" }],
      }).success,
    ).toBe(false);
  });

  it("rejects a hint containing the correct option's text in either locale", () => {
    const english = safeParseQuizQuestion({
      ...validMcq,
      hints: [{ en: "It is an apple!", bn: "ভালো করে দেখো।" }],
    });
    expect(english.success).toBe(false);
    if (english.success) throw new Error("expected the parse to fail");
    expect(english.error.issues[0]?.path).toEqual(["hints", 0]);

    expect(
      safeParseQuizQuestion({
        ...validMcq,
        hints: [{ en: "Look closely.", bn: "এটা আপেল।" }],
      }).success,
    ).toBe(false);
  });

  it("checks the answer on drag_answer and picture_select", () => {
    expect(
      safeParseQuizQuestion({
        ...validDragAnswer,
        hints: [{ en: "The sky is blue on a clear day.", bn: "দেখো।" }],
      }).success,
    ).toBe(false);
    // Picture options may carry no text; give the correct one a label so there is something to leak.
    const labelled = {
      ...validPictureSelect,
      options: validPictureSelect.options.map((option) =>
        option.id === validPictureSelect.correctOptionId
          ? { ...option, text: { en: "Mango", bn: "আম" } }
          : option,
      ),
    };
    expect(safeParseQuizQuestion(labelled).success).toBe(true);
    expect(
      safeParseQuizQuestion({
        ...labelled,
        hints: [{ en: "It is a yellow fruit.", bn: "এটা আম।" }],
      }).success,
    ).toBe(false);
  });

  it("refuses a match_pair hint naming both sides of a pair, allows one side", () => {
    expect(
      safeParseQuizQuestion({
        ...validMatchPair,
        hints: [{ en: "A dog says woof.", bn: "দেখো।" }],
      }).success,
    ).toBe(false);
    expect(
      safeParseQuizQuestion({
        ...validMatchPair,
        hints: [{ en: "What does a dog say?", bn: "কুকুর কী বলে?" }],
      }).success,
    ).toBe(true);
  });
});

describe("hintRevealsAnswer", () => {
  it.each([
    [{ en: "Count to five." }, { en: "five" }, true],
    [{ en: "Count to FIVE." }, { en: "five" }, true],
    [{ en: "Think of the fiveteen pens." }, { en: "five" }, false],
    [{ en: "It is 12." }, { en: "2" }, false],
    [{ en: "It is 2." }, { en: "2" }, true],
    [{ bn: "নীলাকাশ দেখো" }, { bn: "নীল" }, false],
    [{ bn: "আকাশ নীল" }, { bn: "নীল" }, true],
    [{ bn: "গুনে দেখো, ৫টি আম আছে" }, { bn: "৫" }, true],
    [{ bn: "১৫টি আম" }, { bn: "৫" }, false],
    [{ en: "There are 5 apples." }, { en: "5" }, true],
    [{ en: "Look up (a+b)." }, { en: "(a+b)" }, true],
    [{ en: "Anything" }, {}, false],
  ])("hint %j with answer %j → %s", (hint, answer, expected) => {
    expect(hintRevealsAnswer(hint, answer)).toBe(expected);
  });
});
