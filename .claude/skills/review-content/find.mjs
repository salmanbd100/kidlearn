// node .claude/skills/review-content/find.mjs <page link, id, slug or words from its name>
// Finds lessons and stories in the local database. One match: prints all of it. Several: lists them. Reads only.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const drafts = join(root, "content/drafts");
const UUID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i;

/** Runs one query that returns one JSON value. Never put the owner's words in `sql`: only ids that match `UUID`. */
function query(sql) {
  try {
    return JSON.parse(
      execFileSync(
        "docker",
        [
          "exec",
          "kidlearn-postgres",
          "psql",
          "-U",
          "postgres",
          "-d",
          "kidlearn",
          "-At",
          "-c",
          sql,
        ],
        {
          encoding: "utf8",
          maxBuffer: 64 * 1024 * 1024,
          stdio: ["ignore", "pipe", "pipe"],
        },
      ),
    );
  } catch (error) {
    console.error(
      `The local database did not answer. Start it: docker compose up -d postgres\n${error.stderr ?? error.message}`,
    );
    process.exit(1);
  }
}

const words = process.argv.slice(2).join(" ").trim();
if (words === "") {
  console.error(
    "Give a page link, an id, a slug, or words from the name of a lesson, story, topic or subject.",
  );
  process.exit(1);
}

const all = query(`select json_agg(one) from (
  select 'lesson' kind, l.id, l.slug, l.title, l.status, l."gradeLevels" classes,
    t.id "topicId", t.slug topic, t.name "topicName", s.id "subjectId", s.slug subject, s.name "subjectName",
    l."activityId", a.status activity, l."quizId", q.status quiz,
    (select string_agg(title, ' ') from "LessonTranslation" where "lessonId" = l.id) titles,
    concat_ws(' ', (select string_agg(name, ' ') from "TopicTranslation" where "topicId" = t.id),
      (select string_agg(name, ' ') from "SubjectTranslation" where "subjectId" = s.id)) places,
    row_number() over (order by s."sortOrder", t."sortOrder", l."sortOrder") place
  from "Lesson" l join "Topic" t on t.id = l."topicId" join "Subject" s on s.id = t."subjectId"
    left join "Activity" a on a.id = l."activityId" left join "Quiz" q on q.id = l."quizId"
  union all
  select 'story', st.id, st.slug, st.title, st.status, st."gradeLevels", null, null, null, null, 'stories', 'Stories',
    null, null, null, null,
    (select string_agg(title, ' ') from "StoryTranslation" where "storyId" = st.id), null, 100000
  from "Story" st order by place, slug) one`);

const plain = (text) =>
  (text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

function findMatches() {
  const id = words.match(UUID)?.[0].toLowerCase();
  if (id !== undefined) {
    return all.filter((one) =>
      [one.id, one.topicId, one.subjectId, one.activityId, one.quizId].includes(
        id,
      ),
    );
  }
  const wanted = plain(words);
  const isExact = (one) =>
    [one.slug, one.title].some((name) => plain(name) === wanted);
  const exact = all.filter(isExact);
  if (exact.length > 0) return exact;

  const parts = wanted
    .split(" ")
    .filter((word) => !["lesson", "story", "topic", "subject"].includes(word));
  if (parts.length === 0) return [];
  const hasAll = (text) => parts.every((word) => plain(text).includes(word));
  const named = all.filter((one) =>
    hasAll(`${one.slug} ${one.title} ${one.titles}`),
  );
  // A topic or subject name means everything in it, so it is tried only when no title fits.
  return named.length > 0
    ? named
    : all.filter((one) =>
        hasAll(
          `${one.titles} ${one.slug} ${one.topic} ${one.topicName} ${one.subject} ${one.subjectName} ${one.places}`,
        ),
      );
}

const matches = plain(words) === "" ? [] : findMatches();

if (matches.length === 0) {
  console.error(
    `Nothing here matches "${words}". It may be only on the live site, or have another name.`,
  );
  process.exit(1);
}

const SITE = "http://localhost:3000";
/** Only a lesson has a preview; a story is read in the admin panel, or by a signed-in child once it is published. */
const openAt = (one) =>
  one.kind === "lesson"
    ? `${SITE}/lesson/${one.id}?preview=1 (Bangla: add &lang=bn)`
    : `${SITE}/admin/stories${one.status === "published" ? `, or as a child ${SITE}/stories/${one.id}` : ""}`;
const draftFiles = new Map(
  (existsSync(drafts) ? readdirSync(drafts) : [])
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => {
      try {
        const { kind, slug } = JSON.parse(
          readFileSync(join(drafts, name), "utf8"),
        );
        return [[`${kind}/${slug}`, `content/drafts/${name}`]];
      } catch {
        return [];
      }
    }),
);

function describe(one) {
  const place = one.topic ? `${one.subject} / ${one.topic}` : "stories";
  const unpublished = ["activity", "quiz"].filter(
    (part) => one.kind === "lesson" && one[part] !== one.status,
  );
  return [
    `${one.kind} "${one.title}" (${one.slug}), ${one.status}, ${one.classes.join(", ")}, in ${place}`,
    `  id:      ${one.id}`,
    `  file:    ${draftFiles.get(`${one.kind}/${one.slug}`) ?? "none: made in the admin panel"}`,
    `  open:    ${openAt(one)}`,
    ...unpublished.map(
      (part) =>
        `  NOTE:    its ${part} is ${one[part] ?? "missing"}, not ${one.status}`,
    ),
  ].join("\n");
}

if (matches.length > 1) {
  console.log(`${matches.length} match:\n`);
  console.log(matches.map(describe).join("\n"));
  process.exit(0);
}

const [found] = matches;
const content = query(
  found.kind === "story"
    ? `select json_build_object('theme', s.theme, 'cover', (select url from "MediaAsset" where id = s."coverAssetId"),
        'translations', (select json_object_agg(language, json_build_object('title', title, 'moral', moral))
          from "StoryTranslation" where "storyId" = s.id),
        'pages', (select json_agg(json_build_object('page', p."sortOrder",
            'picture', (select url from "MediaAsset" where id = p."illustrationAssetId"),
            'text', (select json_object_agg(language, text) from "StoryPageTranslation" where "storyPageId" = p.id))
          order by p."sortOrder") from "StoryPage" p where p."storyId" = s.id),
        'quiz', s.quiz) from "Story" s where s.id = '${found.id}'`
    : `select json_build_object('conceptsIntroduced', l."conceptsIntroduced",
        'translations', (select json_object_agg(language, json_build_object('title', title, 'introScript', "introScript"))
          from "LessonTranslation" where "lessonId" = l.id),
        'explainer', l.explainer, 'activity', (select definition from "Activity" where id = l."activityId"),
        'quiz', (select json_agg(definition order by "sortOrder") from "QuizQuestion" where "quizId" = l."quizId"))
      from "Lesson" l where l.id = '${found.id}'`,
);
console.log(describe(found));
if (found.kind === "lesson") {
  const siblings = all.filter((one) => one.topicId === found.topicId);
  console.log(
    `  topic:   ${siblings.map((one) => (one === found ? `[${one.slug}]` : one.slug)).join(", ")}`,
  );
}
const file = draftFiles.get(`${found.kind}/${found.slug}`);
const draft = file && JSON.parse(readFileSync(join(root, file), "utf8"));

/** Shows the picture file on this computer beside its link, wherever the draft has one in the same place. */
function addLocalPictures(value, local) {
  if (typeof value === "string") {
    const isUpload = value.startsWith("https://") && value !== local;
    return isUpload && typeof local === "string" && !local.startsWith("http")
      ? { file: join("content/drafts", local), url: value }
      : value;
  }
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).map(([key, child]) => [
    key,
    addLocalPictures(child, local?.[key]),
  ]);
  return Array.isArray(value)
    ? entries.map(([, child]) => child)
    : Object.fromEntries(entries);
}

const ANSWERS = [
  "correctOptionId",
  "correctPairs",
  "correctMappings",
  "pairs",
  "hints",
];
/** Takes the answers out, so a reviewer can answer first and compare afterwards. */
function splitAnswers(part) {
  const entries = Object.entries(part ?? {});
  const isAnswer = ([key]) => ANSWERS.includes(key);
  return [
    Object.fromEntries(entries.filter((one) => !isAnswer(one))),
    Object.fromEntries(entries.filter(isAnswer)),
  ];
}

const shown = addLocalPictures(content, draft);
const quiz = (shown.quiz ?? []).map(splitAnswers);
const [activity, activityAnswers] = splitAnswers(shown.activity);
const print = (value) => console.log(JSON.stringify(value, null, 2));

if (draft) {
  console.log(
    "  A picture's `file` is matched by its place in the draft: run content:diff to know the two are the same.",
  );
}
console.log("");
print({
  ...shown,
  ...(shown.activity && { activity }),
  quiz: quiz.map(([question], index) => ({ number: index + 1, ...question })),
});
console.log(
  "\nANSWERS AND HINTS: answer everything yourself before reading on.\n",
);
print({
  ...(shown.activity && { activity: activityAnswers }),
  quiz: quiz.map(([, answers], index) => ({ number: index + 1, ...answers })),
});
