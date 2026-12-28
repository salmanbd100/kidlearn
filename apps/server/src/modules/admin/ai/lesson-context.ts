/** What a lesson taught, in words a question writer can be grounded in (spec 46). */
import { readExplainer } from "@kidlearn/types";
import { z } from "zod";
import { prisma } from "../../../config/prisma.js";

// Loose on purpose: it also reads a model's answer before that answer has been validated.
const CardTextSchema = z.object({
  cards: z.array(
    z.object({
      title: z.record(z.string()),
      body: z.record(z.string()),
    }),
  ),
});

export function describeCards(explainer: unknown): string {
  const parsed = CardTextSchema.safeParse(explainer);
  if (!parsed.success) return "";

  return parsed.data.cards
    .flatMap(({ title, body }) =>
      Object.entries(body).map(
        ([language, text]) =>
          `- (${language}) ${title[language] ?? ""}: ${text}`,
      ),
    )
    .join("\n");
}

export async function buildLessonContext(lesson: {
  aiJobId: string | null;
  /** The stored column, so an admin's edits to the cards are what the questions are written from. */
  explainer?: unknown;
  title: string;
  translations: Array<{ language: string; title: string; introScript: string }>;
}): Promise<string> {
  const generated =
    lesson.aiJobId === null
      ? undefined
      : await readGeneratedContext(lesson.aiJobId);
  const stored = readExplainer(lesson.explainer);
  const cards = stored.success ? describeCards(stored.data) : "";

  const taught =
    cards === ""
      ? // Lessons generated before spec 46 recorded their teaching text as a narration script.
        generated?.narration
      : `What its cards teach:\n${cards}`;

  return [generated?.objectives, taught ?? describeIntro(lesson)]
    .filter((one): one is string => one !== undefined)
    .join("\n\n");
}

function describeIntro(lesson: {
  title: string;
  translations: Array<{ language: string; title: string; introScript: string }>;
}): string {
  const intros = lesson.translations
    .map((one) => `- (${one.language}) ${one.title}: ${one.introScript}`)
    .join("\n");

  return [
    "Only the lesson's introduction is recorded, not its full teaching script, so keep the questions",
    "to what the title and this introduction plainly cover — do not invent material.",
    intros === "" ? `- ${lesson.title}` : intros,
  ].join("\n");
}

const RecordedLessonSchema = z.object({
  parsed: z.object({
    learningObjectives: z.array(z.string()).catch([]).default([]),
    narrationScript: z.record(z.string()).catch({}).default({}),
  }),
});

async function readGeneratedContext(
  aiJobId: string,
): Promise<{ objectives?: string; narration?: string }> {
  const job = await prisma.aIGenerationJob.findUnique({
    where: { id: aiJobId },
    select: { rawOutput: true },
  });
  const record = RecordedLessonSchema.safeParse(job?.rawOutput);
  if (!record.success) return {};

  const { learningObjectives, narrationScript } = record.data.parsed;
  const narration = Object.entries(narrationScript)
    .map(([language, text]) => `(${language}) ${text}`)
    .join("\n\n");

  return {
    ...(learningObjectives.length === 0
      ? {}
      : {
          objectives: `Learning objectives:\n${learningObjectives.map((one) => `- ${one}`).join("\n")}`,
        }),
    ...(narration === ""
      ? {}
      : { narration: `Narration script:\n${narration}` }),
  };
}
