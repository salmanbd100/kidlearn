// node .claude/skills/plan-content/check-plan.mjs content-doc/<class>-<subject>/plan.md: is the plan in the shape every book uses?
// It checks the shape, never the teaching. Changes nothing.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error(
    "Usage: node .claude/skills/plan-content/check-plan.mjs content-doc/<class>-<subject>/plan.md",
  );
  process.exit(1);
}

const text = readFileSync(file, "utf8");
const folder = basename(dirname(resolve(file)));
const problems = [];

/** `—` is a lesson or a whole plan with no book behind it. */
function parsePages(cell) {
  if (cell.trim() === "—") return [];
  return cell.split(",").flatMap((part) => {
    const range = part.trim().match(/^(\d+)(?:[–-](\d+))?$/);
    if (!range) return [Number.NaN];
    const [from, to] = [+range[1], +(range[2] ?? range[1])];
    if (to < from) return [Number.NaN];
    return Array.from({ length: to - from + 1 }, (_, index) => from + index);
  });
}

if (!/^class-[1-5]-[a-z-]+$/.test(folder))
  problems.push(`Folder "${folder}" is not named like class-1-bangla.`);
if (
  !/^\*\*Status:\*\* (waiting for approval|approved \d{4}-\d{2}-\d{2})$/m.test(
    text,
  )
)
  problems.push(
    'The status line must be "**Status:** waiting for approval" or "**Status:** approved <date>".',
  );
const approved = text.match(/^\*\*Status:\*\* approved (.+)$/m)?.[1];
if (approved && Number.isNaN(Date.parse(approved)))
  problems.push(`"${approved}" is not a date.`);
const hasBook = !/^\*\*Pages to cover:\*\* —$/m.test(text);
if (
  hasBook &&
  !readdirSync(dirname(file)).some((name) => name.endsWith(".pdf"))
)
  problems.push("The book's PDF is not in the folder.");

const SECTIONS = [
  "Decisions already made",
  "To decide",
  "The shape of a lesson",
  "Puzzle Time",
  "Where to improve on the book",
  "Book: ",
];
const headings = [...text.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
const order = SECTIONS.map((section) =>
  headings.findIndex((heading) => heading.startsWith(section)),
);
SECTIONS.forEach((section, index) => {
  if (order[index] === -1) problems.push(`Section "## ${section}" is missing.`);
});
for (const section of text.split(/^## /m).slice(1)) {
  const [heading, ...body] = section.split("\n");
  const rows = body.filter((line) => line.startsWith("|"));
  if (!body.some((line) => /[^\s-]/.test(line)) || rows.length === 2)
    problems.push(`"## ${heading}" is empty. Write "Nothing now." in it.`);
}
const present = order.filter((index) => index !== -1);
if (present.some((place, index) => index > 0 && place < present[index - 1]))
  problems.push(`The sections must be in this order: ${SECTIONS.join(", ")}.`);

const book = text.split(/^## Book: .+$/m)[1] ?? "";
// The maths slugs were made as `c1-math-…` before the folders, and a slug never changes.
const prefix = folder
  .replace(/^class-(\d)-/, "c$1-")
  .replace(/-maths$/, "-math");
const chapters = [];
for (const line of book.split("\n")) {
  const chapter = line.match(/^### Ch (\d+)\. (.+?) · (.*)`([a-z0-9-]+)`\s*$/);
  const lesson = line.match(/^\| (.+?) \| `([a-z0-9-]+)` \| (.+?) \|$/);
  if (chapter) {
    const expected = `${prefix}-${chapter[1].padStart(2, "0")}-`;
    chapters.push({
      name: `Ch ${chapter[1]}`,
      pages: chapter[3].match(/pages? ([\d–-]+)/)?.[1],
      lessons: [],
    });
    if (+chapter[1] !== chapters.length)
      problems.push(`Ch ${chapter[1]} is out of order.`);
    if (!chapter[4].startsWith(expected))
      problems.push(`Topic ${chapter[4]} must start with ${expected}`);
  } else if (/^#{1,6} /.test(line)) {
    problems.push(`The status command cannot read this heading: ${line}`);
  } else if (lesson) {
    if (!chapters.length) problems.push(`${lesson[2]} is before any chapter.`);
    chapters.at(-1)?.lessons.push({ slug: lesson[2], pages: lesson[3] });
  } else if (line.startsWith("|") && !/^\| (Lesson \| Slug|---)/.test(line)) {
    problems.push(`The status command cannot read this row: ${line}`);
  }
}

const isPuzzle = ({ slug }) => slug.includes("-puzzle-");
const lessons = chapters.flatMap((chapter) => chapter.lessons);
for (const { name, pages, lessons: own } of chapters) {
  if (!own.length) problems.push(`${name} has no lessons.`);
  if (own.slice(0, -1).some(isPuzzle))
    problems.push(`${name}: Puzzle Time must be the last lesson.`);
  const used = own
    .filter((one) => !isPuzzle(one))
    .flatMap((one) => parsePages(one.pages));
  const stated = pages && parsePages(pages);
  if (stated && !stated.some((page) => used.includes(page)))
    problems.push(
      `${name} says pages ${pages}, but no lesson in it uses them.`,
    );
}
lessons.filter(isPuzzle).forEach(({ slug }, index) => {
  if (slug !== `${prefix}-puzzle-${index + 1}`)
    problems.push(`${slug} must be ${prefix}-puzzle-${index + 1}.`);
});

const taken = new Map();
const docs = join(root, "content-doc");
const others = (existsSync(docs) ? readdirSync(docs) : [])
  .map((name) => join(docs, name, "plan.md"))
  .filter((other) => existsSync(other) && resolve(other) !== resolve(file));
for (const other of others)
  for (const [, slug] of readFileSync(other, "utf8").matchAll(
    /^\| .+? \| `([a-z0-9-]+)` \|/gm,
  ))
    taken.set(slug, other);
for (const { slug } of lessons) {
  if (taken.has(slug))
    problems.push(`${slug} is used twice, also in ${taken.get(slug)}.`);
  taken.set(slug, file);
  if (!slug.startsWith(prefix.slice(0, 3)))
    problems.push(`${slug} must start with ${prefix.slice(0, 3)}`);
}

const range = text.match(/^\*\*Pages to cover:\*\* (.+)$/m);
if (!range) {
  problems.push('The line "**Pages to cover:** 1–80" is missing.');
} else {
  const wanted = new Set(parsePages(range[1]));
  const covered = new Set();
  for (const lesson of lessons.filter((one) => !isPuzzle(one)))
    for (const page of parsePages(lesson.pages)) {
      if (!wanted.has(page))
        problems.push(
          `${lesson.slug}: "${lesson.pages}" has a page outside the book, or is not written like 3–5.`,
        );
      covered.add(page);
    }
  const missing = [...wanted].filter((page) => !covered.has(page));
  if (missing.length)
    problems.push(`No lesson covers page ${missing.join(", ")}.`);
}

const counts = {
  topics: chapters.length,
  lessons: lessons.filter((one) => !isPuzzle(one)).length,
  puzzles: lessons.filter(isPuzzle).length,
};
const makes = `${counts.topics} topics, ${counts.lessons} book lessons and ${counts.puzzles} Puzzle Time lessons`;
if (!text.includes(`**Makes:** ${makes}.`))
  problems.push(`The totals line must be "**Makes:** ${makes}."`);

if (problems.length) {
  console.error(problems.map((problem) => `- ${problem}`).join("\n"));
  process.exit(1);
}
console.log(`The shape is right: ${makes}.`);
