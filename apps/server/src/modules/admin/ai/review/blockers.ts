import { isNarrationExpected } from "@kidlearn/types";
import { PLACEHOLDER_ASSET_HOST } from "../placeholder-assets.js";
import type { JobRow, LinkedRow, ReviewWriter } from "./job.js";

export async function readBlockers(
  row: JobRow,
  linked: LinkedRow[],
  tx: ReviewWriter,
): Promise<string[]> {
  if (row.status !== "awaiting_review") return [];

  const blockers: string[] = [];

  const moved = linked.filter((one) => one.status !== "draft");
  for (const one of moved) {
    blockers.push(
      `${one.label} is ${one.status}, not draft — it has been changed since this job was generated.`,
    );
  }

  // An MCP lesson draft arrives without cards until spec 46's second phase, so an admin adds them before approving.
  for (const one of linked) {
    if (one.hasExplainer === false) {
      blockers.push(
        `${one.label} has no explainer cards — add 3–6 in the lesson editor before approving (spec 44).`,
      );
    }
  }

  for (const label of readPlaceholderExplainer(linked)) {
    blockers.push(
      `${label} has an explainer card still pointing at a generated placeholder asset that was never replaced.`,
    );
  }

  const questions = await tx.quizQuestion.findMany({
    where: { aiJobId: row.id },
    select: { id: true, quizId: true, sortOrder: true, definition: true },
    orderBy: { sortOrder: "asc" },
  });

  for (const label of readPlaceholderQuestions(questions)) {
    blockers.push(
      `${label} still points at a generated placeholder asset that was never replaced.`,
    );
  }

  for (const label of await readUnnarratedQuestions(questions, tx)) {
    blockers.push(
      `${label} has no narration, and its lesson is for a class still learning to read (FR-QUIZ-05).`,
    );
  }

  return blockers;
}

function readPlaceholderExplainer(linked: LinkedRow[]): string[] {
  return linked
    .filter((one) =>
      JSON.stringify(one.explainer ?? null).includes(PLACEHOLDER_ASSET_HOST),
    )
    .map((one) => one.label);
}

type JobQuestion = {
  id: string;
  quizId: string;
  sortOrder: number;
  definition: unknown;
};

// Matched on `PLACEHOLDER_ASSET_HOST`: `pending://` was never viable as `AssetRefSchema.url` requires `https://`.
function readPlaceholderQuestions(questions: JobQuestion[]): string[] {
  return questions
    .filter((one) =>
      JSON.stringify(one.definition).includes(PLACEHOLDER_ASSET_HOST),
    )
    .map((one) => `Question ${one.sortOrder}`);
}

// Payload audio became optional for Class 3–5 (spec 43); the generator can now leave it out for a Class 1 lesson as
// well, and with no placeholder to find, the check above would let that question publish silently.
async function readUnnarratedQuestions(
  questions: JobQuestion[],
  tx: ReviewWriter,
): Promise<string[]> {
  const unnarrated = questions.filter((one) => !hasPromptAudio(one.definition));
  if (unnarrated.length === 0) return [];

  const lessons = await tx.lesson.findMany({
    where: {
      quizId: { in: [...new Set(unnarrated.map((one) => one.quizId))] },
    },
    select: { quizId: true, gradeLevels: true },
  });
  const quizIdsExpectingNarration = new Set(
    lessons
      .filter((lesson) => isNarrationExpected(lesson.gradeLevels))
      .map((lesson) => lesson.quizId),
  );

  return unnarrated
    .filter((one) => quizIdsExpectingNarration.has(one.quizId))
    .map((one) => `Question ${one.sortOrder}`);
}

function hasPromptAudio(definition: unknown): boolean {
  return (
    typeof definition === "object" &&
    definition !== null &&
    "promptAudio" in definition &&
    definition.promptAudio !== undefined
  );
}
