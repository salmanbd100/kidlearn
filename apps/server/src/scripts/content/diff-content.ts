import { readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ContentStatus } from "@kidlearn/db";
import { LOCALES } from "@kidlearn/types";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { uploadFolderFor } from "../../modules/admin/media/media.service.js";
import { assertLocalDatabase } from "./database.js";
import { checkDraft } from "./draft-schema.js";
import { locateImages } from "./local-images.js";
import { findLoaded } from "./publish-content.js";

export interface Difference {
  /** Where in the draft file, e.g. `pages.2.text.bn`. */
  path: string;
  file: unknown;
  database: unknown;
}

export interface ContentDiff {
  kind: "lesson" | "story";
  slug: string;
  status: ContentStatus;
  differences: Difference[];
}

/** What a draft file says beside what the local database holds, for everything a load would overwrite. Writes nothing. */
export async function diffContent(file: string): Promise<ContentDiff> {
  const { kind, id, slug } = await findLoaded(file);
  const { value } = locateImages(
    JSON.parse(readFileSync(file, "utf8")),
    dirname(file),
  );
  const checked = checkDraft(value);
  // A file older than today's rules can still be compared, only without the schemas' defaults filled in.
  const wanted = checked.ok ? checked.draft : value;
  const { status, content } = await (kind === "story"
    ? readStory(id)
    : readLesson(id));
  const differences = compare(namePictures(wanted), namePictures(content));
  return { kind, slug, status, differences };
}

async function readStory(id: string) {
  const story = await prisma.story.findUniqueOrThrow({
    where: { id },
    include: {
      coverAsset: true,
      translations: true,
      pages: {
        orderBy: { sortOrder: "asc" },
        include: { illustrationAsset: true, translations: true },
      },
    },
  });
  const content = {
    kind: "story",
    slug: story.slug,
    title: story.title,
    theme: story.theme,
    gradeLevels: story.gradeLevels,
    cover: story.coverAsset?.url,
    translations: byLanguage(story.translations, ({ title, moral }) => ({
      title,
      moral,
    })),
    pages: story.pages.map((page) => ({
      picture: page.illustrationAsset?.url,
      text: byLanguage(page.translations, ({ text }) => text),
    })),
    quiz: story.quiz,
  };
  return { status: story.status, content };
}

async function readLesson(id: string) {
  const lesson = await prisma.lesson.findUniqueOrThrow({
    where: { id },
    include: {
      topic: { include: { subject: true } },
      translations: true,
      activity: true,
      quiz: { include: { questions: { orderBy: { sortOrder: "asc" } } } },
    },
  });
  const content = {
    kind: "lesson",
    subject: lesson.topic.subject.slug,
    topic: lesson.topic.slug,
    slug: lesson.slug,
    title: lesson.title,
    gradeLevels: lesson.gradeLevels,
    conceptsIntroduced: lesson.conceptsIntroduced,
    translations: byLanguage(lesson.translations, ({ title, introScript }) => ({
      title,
      introScript,
    })),
    explainer: lesson.explainer,
    activity: lesson.activity?.definition,
    quiz: lesson.quiz?.questions.map((one) => one.definition),
  };
  return { status: lesson.status, content };
}

function byLanguage<Row extends { language: string }, T>(
  rows: readonly Row[],
  pick: (row: Row) => T,
): Record<string, T | undefined> {
  return Object.fromEntries(
    LOCALES.map((language) => {
      const row = rows.find((one) => one.language === language);
      return [language, row && pick(row)];
    }),
  );
}

const UPLOADED_PICTURE = new RegExp(
  `/image/upload/(?:v\\d+/)?${uploadFolderFor("image")}/([^/.]+)(?:\\.\\w+)?$`,
);

/** A file on this computer and its uploaded copy share a name made from the picture's contents, so compare that. */
function namePictures(value: unknown): unknown {
  if (typeof value === "string") {
    const name = UPLOADED_PICTURE.exec(value)?.[1];
    return name === undefined ? value : `picture ${name}`;
  }
  if (Array.isArray(value)) return value.map(namePictures);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, namePictures(child)]),
    );
  }
  return value;
}

/** Null, absent and an empty list all mean "nothing here": a file leaves out what the database stores as empty. */
const isNothing = (value: unknown) =>
  value === undefined ||
  value === null ||
  (Array.isArray(value) && value.length === 0);

function compare(file: unknown, database: unknown, path = ""): Difference[] {
  if (isNothing(file) && isNothing(database)) return [];
  if (
    typeof file === "object" &&
    typeof database === "object" &&
    file !== null &&
    database !== null &&
    Array.isArray(file) === Array.isArray(database)
  ) {
    const keys = new Set([...Object.keys(file), ...Object.keys(database)]);
    return [...keys].flatMap((key) =>
      compare(
        Reflect.get(file, key),
        Reflect.get(database, key),
        path === "" ? key : `${path}.${key}`,
      ),
    );
  }
  return file === database ? [] : [{ path, file, database }];
}

const show = (value: unknown) =>
  isNothing(value) ? "(nothing)" : JSON.stringify(value);

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isDirectRun) {
  const files = process.argv.slice(2).filter((argument) => argument !== "--");
  try {
    if (files.length === 0) {
      throw new Error("Usage: pnpm content:diff <file.json> [more files]");
    }
    assertLocalDatabase(env.DATABASE_URL);
    for (const file of files) {
      try {
        // pnpm runs this from apps/server; `INIT_CWD` is where the command was typed.
        const { kind, slug, status, differences } = await diffContent(
          resolve(process.env.INIT_CWD ?? process.cwd(), file),
        );
        console.log(
          `${kind} "${slug}" (${status}): ${differences.length === 0 ? "the file and the database are the same" : `${differences.length} difference(s)`}`,
        );
        for (const one of differences) {
          console.log(
            `  ${one.path}\n    file:     ${show(one.file)}\n    database: ${show(one.database)}`,
          );
        }
      } catch (error) {
        console.error(
          `Not compared: ${file} — ${error instanceof Error ? error.message : String(error)}`,
        );
        process.exitCode = 1;
      }
    }
  } catch (error) {
    console.error(
      "Failed:",
      error instanceof Error ? error.message : String(error),
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
