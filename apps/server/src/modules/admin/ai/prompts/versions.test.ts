/**
 * Spec 46 D4: a prompt's text and its version move together. When this fails you changed what a model reads: bump the
 * `*_PROMPT_VERSION` beside the prompt, then copy the new version and hash into `RECORDED`.
 */
import { createHash } from "node:crypto";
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
import { buildStoryUserPrompt, STORY_PROMPT_VERSION } from "./story.js";

const LESSON = {
  gradeLevel: "CLASS_2",
  subjectName: "Mathematics",
  topicName: "Addition",
  lessonFocus: "Adding with carrying",
  languages: ["en", "bn"],
} as const;

const SLOT = {
  format: "mcq",
  difficulty: "medium",
  position: 1,
  total: 9,
} as const;

const RENDERED = {
  system: [SYSTEM_PROMPT_VERSION, KIDLEARN_SYSTEM_PROMPT],
  lesson: [LESSON_PROMPT_VERSION, buildLessonUserPrompt(LESSON)],
  explainer: [
    EXPLAINER_PROMPT_VERSION,
    buildExplainerUserPrompt({
      ...LESSON,
      learningObjectives: ["Carry a ten"],
    }),
  ],
  quiz: [
    QUIZ_PROMPT_VERSION,
    buildLessonQuestionUserPrompt({
      ...LESSON,
      ...SLOT,
      cardText: "- (en) Carry: ten ones make a ten.",
    }) +
      buildQuizUserPrompt({
        ...SLOT,
        lessonTitle: "Adding with carrying",
        gradeLevels: ["CLASS_2"],
        lessonContext: "Ten ones make a ten.",
        languages: ["en", "bn"],
      }),
  ],
  story: [
    STORY_PROMPT_VERSION,
    buildStoryUserPrompt({
      gradeLevels: ["CLASS_2"],
      theme: "Sharing",
      worldName: "Jungle",
      worldSlug: "jungle",
      languages: ["en", "bn"],
      pageCount: 7,
    }),
  ],
  parentNote: [
    PARENT_NOTE_PROMPT_VERSION,
    PARENT_NOTE_SYSTEM_PROMPT + buildParentNoteUserPrompt({ activeDays: 3 }),
  ],
} satisfies Record<string, [string, string]>;

const RECORDED: Record<keyof typeof RENDERED, string> = {
  system: "system.v1 4f88624ff6ed04f9",
  lesson: "lesson.v1 719d9f2084e0d6c2",
  explainer: "explainer.v1 796f9c6ae15a8e92",
  quiz: "quiz.v1 2128f630419097e9",
  story: "story.v1 9738cb66576cc38a",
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
