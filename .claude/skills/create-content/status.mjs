// node .claude/skills/create-content/status.mjs: what is made, and what to make next. Reads only; changes nothing.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const drafts = join(root, "content/drafts");

function query(sql) {
  try {
    return execFileSync(
      "docker",
      [
        "exec",
        "kidlearn-postgres",
        "psql",
        "-U",
        "postgres",
        "-d",
        "kidlearn",
        "-AtF",
        "|",
        "-c",
        sql,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    )
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split("|"));
  } catch (error) {
    console.error(
      `The local database did not answer, so progress is unknown. Start it: docker compose up -d postgres\n${error.stderr ?? error.message}`,
    );
    process.exit(1);
  }
}

const books = [];
for (const line of readFileSync(
  join(root, "document/content-plan.md"),
  "utf8",
).split("\n")) {
  const book = line.match(/^## Book: (.+)/);
  const chapter = line.match(/^### Ch (\d+)\. (.+?) · .*`([a-z0-9-]+)`\s*$/);
  const lesson = line.match(/^\| (.+?) \| `([a-z0-9-]+)` \|/);
  if (book) books.push({ name: book[1], chapters: [] });
  else if (/^## /.test(line)) books.push(null);
  else if (chapter)
    books.at(-1)?.chapters.push({
      number: +chapter[1],
      name: chapter[2],
      topic: chapter[3],
      lessons: [],
    });
  else if (/^### /.test(line)) books.at(-1)?.chapters.push({ lessons: [] });
  else if (lesson)
    books
      .at(-1)
      ?.chapters.at(-1)
      ?.lessons.push({ title: lesson[1], slug: lesson[2] });
}

const topics = new Map(query('select slug, status from "Topic"'));
const made = new Map(
  query(
    'select t.slug, l.slug, l.status from "Lesson" l join "Topic" t on t.id = l."topicId"',
  ).map(([topic, slug, status]) => [`${topic}/${slug}`, status]),
);
const briefs = existsSync(drafts)
  ? readdirSync(drafts).filter((name) => /^brief-.*\.md$/.test(name))
  : [];

/** `brief-c1-math-ch01-02.md` covers chapters 1 and 2 of the topics that start with `c1-math-`. */
function findBrief({ number, topic }) {
  return briefs.find((name) => {
    const match = name.match(/^brief-(.+)-ch(\d+)(?:-(\d+))?\.md$/);
    return (
      match &&
      topic.startsWith(`${match[1]}-`) &&
      number >= +match[2] &&
      number <= +(match[3] ?? match[2])
    );
  });
}

for (const book of books.filter(Boolean)) {
  const chapters = book.chapters.filter((one) => one.topic);
  const lessons = chapters.flatMap((chapter) =>
    chapter.lessons.map((lesson) => ({
      ...lesson,
      chapter,
      status:
        made.get(`${chapter.topic}/${lesson.slug}`) ??
        (existsSync(join(drafts, `${lesson.slug}.json`))
          ? "file only"
          : "to do"),
    })),
  );
  const of = (status) => lessons.filter((lesson) => lesson.status === status);
  console.log(
    `\n${book.name}: ${lessons.length} lessons. Published here ${of("published").length}, draft ${of("draft").length}, file only ${of("file only").length}, to do ${of("to do").length}.`,
  );
  for (const lesson of lessons.filter((one) => one.status !== "to do")) {
    console.log(
      `  ${lesson.status.padEnd(9)}  Ch ${lesson.chapter.number}  ${lesson.title} (${lesson.slug})`,
    );
  }

  const next = lessons.find(
    ({ status }) => status === "to do" || status === "file only",
  );
  if (next === undefined) {
    console.log("  Every lesson of this book is made.");
    continue;
  }
  const brief = findBrief(next.chapter);
  console.log(
    `  NEXT       Ch ${next.chapter.number}  ${next.title} (${next.slug})`,
  );
  if (next.status === "file only")
    console.log(
      "             Written but not loaded: run content:load on its file.",
    );
  console.log(
    `             Brief: ${brief ? `content/drafts/${brief}` : "none yet. Write it and get the owner's yes first."}`,
  );
  console.log(
    `             Topic: ${next.chapter.topic} ${topics.has(next.chapter.topic) ? `(${topics.get(next.chapter.topic)})` : "is missing. The owner creates it in the local admin panel."}`,
  );
}
console.log(
  "\nThis is the local database. What is live is shown only by the owner's `pnpm content:push` preview.",
);
