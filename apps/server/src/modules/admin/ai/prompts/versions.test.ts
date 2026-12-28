/**
 * Spec 46 D4: a prompt's text and its version move together. When this fails you changed what a model reads: bump the
 * `*_PROMPT_VERSION` beside the prompt, then copy the new version and hash into `RECORDED`.
 */
import { createHash } from "node:crypto";
import {
  GRADE_LEVELS,
  type GradeLevelValue,
  QUIZ_DIFFICULTIES,
  QUIZ_QUESTION_TYPES,
} from "@kidlearn/types";
import { describe, expect, it } from "vitest";
import {
  buildExplainerUserPrompt,
  EXPLAINER_PROMPT_VERSION,
} from "./explainer.js";
import {
  buildLessonUserPrompt,
  KIDLEARN_SYSTEM_PROMPT,
  LESSON_PROMPT_VERSION,
  SYSTEM_PROMPT_VERSION,
} from "./lesson.js";
import {
  buildParentNoteUserPrompt,
  PARENT_NOTE_PROMPT_VERSION,
  PARENT_NOTE_SYSTEM_PROMPT,
} from "./parent-note.js";
import {
  buildLessonQuestionUserPrompt,
  buildQuizUserPrompt,
  QUIZ_PROMPT_VERSION,
} from "./quiz.js";
import {
  buildReviewUserPrompt,
  REVIEW_PROMPT_VERSION,
  REVIEW_SYSTEM_PROMPT,
} from "./review.js";
import { buildStoryUserPrompt, STORY_PROMPT_VERSION } from "./story.js";

const LESSON = {
  subjectName: "Mathematics",
  topicName: "Addition",
  lessonFocus: "Adding with carrying",
  languages: ["en", "bn"],
} as const;

// Every class, tier and format: each has wording of its own in `CLASS_RULES` or the question schemas.
const forEachClass = (render: (gradeLevel: GradeLevelValue) => string) =>
  GRADE_LEVELS.map(render).join("\n");

const SLOTS = QUIZ_DIFFICULTIES.flatMap((difficulty) =>
  QUIZ_QUESTION_TYPES.map((format) => ({
    format,
    difficulty,
    position: 1,
    total: 9,
  })),
);

const RENDERED = {
  system: [SYSTEM_PROMPT_VERSION, KIDLEARN_SYSTEM_PROMPT],
  lesson: [
    LESSON_PROMPT_VERSION,
    forEachClass((gradeLevel) =>
      buildLessonUserPrompt({ ...LESSON, gradeLevel }),
    ),
  ],
  explainer: [
    EXPLAINER_PROMPT_VERSION,
    forEachClass((gradeLevel) =>
      buildExplainerUserPrompt({
        ...LESSON,
        gradeLevel,
        learningObjectives: ["Carry a ten"],
      }),
    ),
  ],
  quiz: [
    QUIZ_PROMPT_VERSION,
    forEachClass((gradeLevel) =>
      SLOTS.map(
        (slot) =>
          buildLessonQuestionUserPrompt({
            ...LESSON,
            ...slot,
            gradeLevel,
            cardText: "- (en) Carry: ten ones make a ten.",
          }) +
          buildQuizUserPrompt({
            ...slot,
            lessonTitle: "Adding with carrying",
            gradeLevels: [gradeLevel],
            lessonContext: "Ten ones make a ten.",
            languages: ["en", "bn"],
          }),
      ).join("\n"),
    ),
  ],
  story: [
    STORY_PROMPT_VERSION,
    forEachClass((gradeLevel) =>
      buildStoryUserPrompt({
        gradeLevels: [gradeLevel],
        theme: "Sharing",
        worldName: "Jungle",
        worldSlug: "jungle",
        languages: ["en", "bn"],
        pageCount: 7,
      }),
    ),
  ],
  review: [
    REVIEW_PROMPT_VERSION,
    REVIEW_SYSTEM_PROMPT +
      forEachClass((gradeLevel) =>
        buildReviewUserPrompt({
          type: "lesson",
          brief: {
            gradeLevels: [gradeLevel],
            languages: ["en", "bn"],
            subjectName: "Mathematics",
          },
          draft: { title: { en: "Carrying" } },
        }),
      ),
  ],
  parentNote: [
    PARENT_NOTE_PROMPT_VERSION,
    PARENT_NOTE_SYSTEM_PROMPT + buildParentNoteUserPrompt({ activeDays: 3 }),
  ],
} satisfies Record<string, [string, string]>;

const RECORDED: Record<keyof typeof RENDERED, string> = {
  system: "system.v1 4f88624ff6ed04f9",
  lesson: "lesson.v1 53cb59a3d944f716",
  explainer: "explainer.v1 9604761d83651559",
  quiz: "quiz.v1 70080a126e3ec67b",
  story: "story.v1 05e0049f1e207869",
  review: "review.v1 2ea2e0bad648a9a0",
  parentNote: "parentNote.v1 377f2c6d19274324",
};

describe("prompt versions", () => {
  it.each(Object.keys(RENDERED) as (keyof typeof RENDERED)[])(
    "%s reads as it did at its recorded version",
    (name) => {
      const [version, text] = RENDERED[name];
      const hash = createHash("sha256").update(text).digest("hex").slice(0, 16);

      expect(`${version} ${hash}`).toBe(RECORDED[name]);
    },
  );
});
