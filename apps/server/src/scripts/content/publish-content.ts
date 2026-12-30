import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { transitionContent } from "../../modules/admin/content/content.service.js";
import { transitionStory } from "../../modules/admin/content/story.service.js";
import { transitionEditorContent } from "../../modules/admin/content-editors/content-editors.service.js";
import { assertLocalDatabase } from "./database.js";
import { readWaiting, removeWaiting, type Waiting } from "./waiting-list.js";

const FileSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("story"), slug: z.string() }),
  z.object({
    kind: z.literal("lesson"),
    slug: z.string(),
    subject: z.string(),
    topic: z.string(),
  }),
]);

/** The story or lesson a draft file was loaded into. */
export async function findLoaded(file: string): Promise<Waiting> {
  const named = FileSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const row =
    named.kind === "story"
      ? await prisma.story.findUnique({
          where: { slug: named.slug },
          select: { id: true },
        })
      : await prisma.lesson.findFirst({
          where: {
            slug: named.slug,
            topic: { slug: named.topic, subject: { slug: named.subject } },
          },
          select: { id: true },
        });
  if (!row) {
    throw new Error("not in the local database — load it first");
  }
  return { kind: named.kind, id: row.id, slug: named.slug };
}

/** Publishes through the admin panel's own services, so whatever the panel would refuse is refused here. */
export async function publishContent({
  kind,
  id,
}: Pick<Waiting, "kind" | "id">): Promise<"published" | "already-published"> {
  if (kind === "story") {
    const story = await prisma.story.findUniqueOrThrow({ where: { id } });
    if (story.status === "published") return "already-published";
    await transitionStory(id, "published");
    return "published";
  }

  const { status, activity, quiz } = await prisma.lesson.findUniqueOrThrow({
    where: { id },
    select: {
      status: true,
      activity: { select: { id: true, status: true } },
      quiz: { select: { id: true, status: true } },
    },
  });
  // The lesson goes last: if a part is refused, no child meets a lesson with that part missing.
  if (activity?.status === "draft") {
    await transitionEditorContent("activities", activity.id, "published");
  }
  if (quiz?.status === "draft") {
    await transitionEditorContent("quizzes", quiz.id, "published");
  }
  if (status === "draft") {
    await transitionContent("lessons", id, "published", null);
  }
  return [status, activity?.status, quiz?.status].includes("draft")
    ? "published"
    : "already-published";
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isDirectRun) {
  const files = process.argv.slice(2).filter((argument) => argument !== "--");
  const describe = (error: unknown) =>
    error instanceof Error ? error.message : String(error);
  const fail = (name: string, error: unknown) => {
    console.error(`Not published: ${name} — ${describe(error)}`);
    process.exitCode = 1;
  };
  try {
    assertLocalDatabase(env.DATABASE_URL);
    const chosen: Waiting[] = files.length === 0 ? readWaiting() : [];
    for (const file of files) {
      try {
        // pnpm runs this from apps/server; `INIT_CWD` is where the command was typed.
        chosen.push(
          await findLoaded(
            resolve(process.env.INIT_CWD ?? process.cwd(), file),
          ),
        );
      } catch (error) {
        fail(file, error);
      }
    }
    if (files.length === 0 && chosen.length === 0) {
      console.log(
        "Nothing is waiting. To publish a draft that was never published, name its file: pnpm content:publish <file.json> [more files]",
      );
    }
    for (const one of chosen) {
      try {
        const result = await publishContent(one);
        removeWaiting(one.id);
        console.log(
          `${result === "published" ? "Published" : "Already published:"} ${one.kind} "${one.slug}".`,
        );
      } catch (error) {
        fail(`${one.kind} "${one.slug}"`, error);
      }
    }
  } catch (error) {
    console.error("Failed:", describe(error));
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
