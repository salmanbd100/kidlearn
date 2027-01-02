// node .claude/skills/social-media/social.mjs <command>: the weeks of social posts in content/social/. Never posts anything.
//   status                              every week, what is ready, and what is next
//   render <week> [picture...]          draw the pictures in week.json, plus sheet.jpg to look at them together
//   check <week>                        every rule a computer can check; exits 1 on a problem
//   live <week> <slug|site>             seen on kidlearn.net today, as a parent would: that lesson, or what a plan post promises
//   approve <week> <id...>              the owner said yes to these pieces as they are now
//   posted <week> <id> <channel> <url|scheduled>
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { picturePage, SIZES, TEMPLATES } from "./templates.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const social = join(root, "content/social");
const drafts = join(root, "content/drafts");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const KINDS = [
  "puzzle",
  "lesson-in-a-minute",
  "lesson-or-story",
  "teach-at-home",
  "why-kidlearn",
  "behind-the-scenes",
];
const CHANNELS = [
  "facebook-post",
  "facebook-reel",
  "instagram-post",
  "instagram-reel",
  "instagram-story",
  "youtube-short",
  "youtube-video",
];
const MONTHLY_FACEBOOK_LINKS = 8;
/** One file has to work as a Reel and a Short. */
const SHORT_VIDEO_SECONDS = 60;
const DAY_MS = 86_400_000;
/** A lesson can be taken down after it was seen, so an old look does not count. */
const LIVE_CHECK_DAYS = 7;

const BANNED = [
  [/NCTB[- ]?(approved|official)/i, "no endorsement exists"],
  [/এনসিটিবি\s*(অনুমোদিত|স্বীকৃত)/, "no endorsement exists"],
  [/full syllabus|সম্পূর্ণ সিলেবাস/i, 'say "a selection of chapters"'],
  [/guarantee|নিশ্চিত ফল|গ্যারান্টি/i, "no promises about results"],
  [/\bIQ\b|আইকিউ|scientifically proven/i, "no study behind it"],
  [/falling behind|পিছিয়ে পড়/i, "never frighten a parent"],
  [
    /free forever|চিরকাল ফ্রি|আজীবন ফ্রি|সব সময় ফ্রি/i,
    "the owner has not decided this",
  ],
  [/#1\b|\bbest app\b|award-winning|সেরা অ্যাপ/i, "not true yet"],
  [/tag \d+ friends|ট্যাগ করুন|comment yes/i, "engagement bait"],
  [
    /সাপ্তাহিক (রিপোর্ট|প্রতিবেদন)|weekly report/i,
    "on hold until checked on the live site",
  ],
  [/পড়ে শোনা(য়|বে)|read[- ]aloud/i, "on hold: the lessons have no recordings"],
  [/সাবস্ক্রাইব কর|লাইক দাও|subscribe/i, "never ask a child to subscribe or like"],
];

/** য় and ড় can each be typed in two ways that look the same. */
const plain = (text) => text.normalize("NFC");
const BANNED_PHRASES = BANNED.map(([pattern, reason]) => [
  new RegExp(plain(pattern.source), pattern.flags),
  reason,
]);

function fail(message) {
  console.error(message);
  process.exit(1);
}

function weekFolder(name) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(name ?? ""))
    fail("Name the week by its Sunday, for example 2027-01-10.");
  return join(social, name);
}

function readWeek(name) {
  const file = join(weekFolder(name), "week.json");
  if (!existsSync(file)) fail(`No ${file}`);
  return JSON.parse(readFileSync(file, "utf8"));
}

function saveWeek(name, week) {
  writeFileSync(
    join(weekFolder(name), "week.json"),
    `${JSON.stringify(week, null, 2)}\n`,
  );
}

/** What the owner approved: any change to the words, time, place or pictures undoes the approval. */
function fingerprint(folder, piece) {
  const { status, approvedAt, approvedHash, posted, ...content } = piece;
  const hash = createHash("sha256").update(JSON.stringify(content));
  for (const file of publishedFiles(piece)) {
    const path = join(folder, file);
    if (existsSync(path)) hash.update(readFileSync(path));
  }
  return hash.digest("hex").slice(0, 16);
}

function publishedFiles(piece) {
  return [
    ...(piece.pictures ?? []).map((picture) => `img/${picture.file}.jpg`),
    ...(piece.video ? [piece.video] : []),
  ];
}

function artPath(folder, art) {
  return [join(folder, art), join(drafts, art)].find((path) =>
    existsSync(path),
  );
}

function allText(piece) {
  const texts = [];
  const walk = (value) => {
    if (typeof value === "string") texts.push(value);
    else if (value && typeof value === "object")
      for (const one of Object.values(value)) walk(one);
  };
  const { title, caption, hashtags, firstComment, answer, script, pictures } =
    piece;
  walk({ title, caption, hashtags, firstComment, answer, script, pictures });
  return texts;
}

function weekNames() {
  if (!existsSync(social)) return [];
  return readdirSync(social)
    .filter((name) => existsSync(join(social, name, "week.json")))
    .sort();
}

/** The admin panel names the post a parent signed up from by these two tags (plan §11). */
const taggedLink = (piece) =>
  `https://kidlearn.net/?lang=bn&utm_source=${piece.channels?.[0]?.split("-")[0]}&utm_campaign=${piece.id}`;

/** The tagged link, which may also open one class (`class=3`) or a part of the page (`#lessons`). */
function isTaggedLink(link, piece) {
  if (!URL.canParse(link)) return false;
  const url = new URL(link);
  if (!/^(#[a-z-]+)?$/.test(url.hash)) return false;
  url.hash = "";
  if (/^[1-5]$/.test(url.searchParams.get("class") ?? ""))
    url.searchParams.delete("class");
  return url.href === taggedLink(piece);
}

const hasLinkOnFacebook = (piece) =>
  piece.hasLink &&
  piece.channels?.some((channel) => channel.startsWith("facebook"));

function facebookLinksIn(month) {
  return weekNames()
    .flatMap((name) => readWeek(name).pieces)
    .filter(
      (piece) => hasLinkOnFacebook(piece) && piece.publishAt?.startsWith(month),
    ).length;
}

const isVideoPiece = (piece) =>
  piece.channels?.some((channel) => /reel|short|video/.test(channel));

/** The folder is named by its Sunday; the week runs to Saturday midnight in Bangladesh. */
function isInWeek(folder, publishAt) {
  const sinceSunday =
    Date.parse(publishAt) - Date.parse(`${basename(folder)}T00:00:00+06:00`);
  return sinceSunday >= 0 && sinceSunday < 7 * DAY_MS;
}

/** What a draft may still lack, but a piece the owner says yes to may not. */
function approvalProblems(folder, piece) {
  const problems = [];
  if (
    isVideoPiece(piece) &&
    !(piece.video && existsSync(join(folder, piece.video)))
  )
    problems.push(
      `the video is not made yet: save it as video/${piece.id}.mp4 and put that path in "video"`,
    );
  if (!(Date.parse(piece.publishAt) > Date.now()))
    problems.push(`publishAt ${piece.publishAt} has passed`);
  return problems;
}

function isSeenLately(date) {
  return Date.now() - Date.parse(date) < (LIVE_CHECK_DAYS + 1) * DAY_MS;
}

/** Any other source is a section of the plan, such as "plan §8 Why 2". */
const isLesson = (source) => /^[a-z0-9]+(-[a-z0-9]+)+$/.test(source ?? "");

function checkPiece(folder, piece) {
  const problems = [];
  const need = (isOk, message) => {
    if (!isOk) problems.push(message);
  };

  need(KINDS.includes(piece.kind), `kind must be one of ${KINDS.join(", ")}`);
  need(
    piece.channels?.length > 0 &&
      piece.channels.every((channel) => CHANNELS.includes(channel)),
    `channels must be from ${CHANNELS.join(", ")}`,
  );
  need(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+06:00$/.test(piece.publishAt ?? ""),
    "publishAt needs Bangladesh time, like 2027-01-10T20:30:00+06:00",
  );
  need(
    isInWeek(folder, piece.publishAt),
    `publishAt is not a real date in the week of ${basename(folder)}`,
  );
  need(
    piece.source,
    "source is missing: the lesson or story slug, or the plan section",
  );
  need(
    !isLesson(piece.source) ||
      [piece.source, `story-${piece.source}`].some((file) =>
        existsSync(join(drafts, `${file}.json`)),
      ),
    `no lesson file content/drafts/${piece.source}.json`,
  );
  need(
    piece.caption?.bn?.trim() && piece.caption?.en?.trim(),
    "caption needs both bn and en",
  );
  need(
    ["parents", "children"].includes(piece.audience),
    "audience must be parents or children",
  );
  need(
    typeof piece.madeForKids === "boolean",
    "madeForKids must be true or false",
  );
  need(
    !(piece.audience === "children" && piece.madeForKids === false),
    "a piece that speaks to children must be madeForKids: true",
  );

  const isVideo = isVideoPiece(piece);
  const isShort = piece.channels?.some((channel) => /reel|short/.test(channel));
  const seconds = (piece.script ?? []).reduce(
    (sum, line) => sum + (line.seconds ?? 0),
    0,
  );
  if (isVideo) {
    need(
      piece.script?.length > 0 &&
        piece.script.every(
          (line) => line.seconds > 0 && line.picture && "voice" in line,
        ),
      "a video needs a script; every line has seconds, picture and voice",
    );
    need(
      !isShort || seconds < SHORT_VIDEO_SECONDS,
      `the script runs ${seconds} seconds; a Reel or Short stays under ${SHORT_VIDEO_SECONDS}`,
    );
  } else {
    need(piece.pictures?.length > 0, "a post needs at least one picture");
  }

  if (piece.kind === "puzzle")
    need(
      piece.answer?.bn && piece.answer?.en,
      "a puzzle needs its answer in bn and en, for the next day",
    );

  const captions = [piece.caption?.bn, piece.caption?.en, piece.firstComment]
    .filter(Boolean)
    .join("\n");
  need(
    Boolean(piece.hasLink) === /https?:\/\/|kidlearn\.net/i.test(captions),
    "hasLink must say whether the caption names an address; Facebook makes a link of a bare kidlearn.net too",
  );
  const links = captions.match(/(https?:\/\/)?kidlearn\.net[^\s]*/gi) ?? [];
  need(
    links.every((link) => isTaggedLink(link, piece)),
    `the link must be ${taggedLink(piece)}, or sign-ups from this piece cannot be counted; only &class=1 to 5 and a part such as #lessons may be added`,
  );
  need(
    !(
      piece.hasLink &&
      piece.channels?.some((channel) => channel.startsWith("instagram"))
    ),
    'Instagram captions cannot hold a link: write "লিংক বায়োতে", and make the Facebook one its own piece',
  );
  const tags = piece.hashtags ?? [];
  need(tags.length <= 5, "5 hashtags at most");
  need(
    tags.every((tag) => /^#\S+$/.test(tag)),
    "a hashtag starts with # and has no spaces",
  );

  for (const text of allText(piece).map(plain))
    for (const [pattern, reason] of BANNED_PHRASES)
      need(!pattern.test(text), `"${text.match(pattern)?.[0]}": ${reason}`);
  need(
    !/[0-9]/.test(
      (piece.caption?.bn ?? "")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/#\S+/g, ""),
    ),
    "the Bangla caption uses English digits",
  );

  for (const picture of piece.pictures ?? []) {
    need(
      /^[a-z0-9-]+$/.test(picture.file ?? ""),
      "a picture's file is a plain name without an ending",
    );
    need(
      TEMPLATES.includes(picture.template),
      `picture template must be one of ${TEMPLATES.join(", ")}`,
    );
    need(
      !picture.size || SIZES[picture.size],
      `picture size must be one of ${Object.keys(SIZES).join(", ")}`,
    );
    need(
      picture.alt?.trim(),
      `${picture.file}: alt is missing (what the picture shows)`,
    );
    for (const art of [picture.art ?? []].flat())
      need(artPath(folder, art), `${picture.file}: no drawing ${art}`);
    need(
      existsSync(join(folder, `img/${picture.file}.jpg`)),
      `${picture.file}: not drawn yet, run render`,
    );
  }

  if (piece.approvedHash && piece.approvedHash !== fingerprint(folder, piece))
    problems.push("changed after the owner approved it: ask again");
  return problems;
}

function check(name) {
  const folder = weekFolder(name);
  const { pieces } = readWeek(name);
  let count = 0;
  const report = (where, message) => {
    count += 1;
    console.log(`✗ ${where}: ${message}`);
  };

  if (new Date(`${name}T00:00:00Z`).getUTCDay() !== 0)
    report(name, "the folder's date is not a Sunday");
  const ids = pieces.map((piece) => piece.id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i)))
    report(id, "two pieces have this id");
  const files = pieces.flatMap(publishedFiles);
  for (const file of new Set(
    files.filter((one, i) => files.indexOf(one) !== i),
  ))
    report(file, "two pieces use this file name");
  for (const piece of pieces)
    for (const problem of new Set(checkPiece(folder, piece)))
      report(piece.id, problem);

  const months = new Set(
    pieces
      .filter(hasLinkOnFacebook)
      .map((piece) => piece.publishAt?.slice(0, 7)),
  );
  for (const month of months) {
    const links = facebookLinksIn(month);
    if (links > MONTHLY_FACEBOOK_LINKS)
      report(
        month,
        `${links} Facebook links this month; ${MONTHLY_FACEBOOK_LINKS} is the limit`,
      );
  }
  console.log(
    count
      ? `${count} to fix.`
      : `OK: ${pieces.length} pieces. This says nothing about meaning, answers or Bangla.`,
  );
  return count === 0;
}

async function render(name, only) {
  if (!existsSync(CHROME)) fail(`Google Chrome is not at ${CHROME}.`);
  const sharp = createRequire(join(root, "node_modules/.pnpm/node_modules/"))(
    "sharp",
  );
  const folder = weekFolder(name);
  const wordmark = pathToFileURL(
    join(root, "document/assets/branding/general/wordmark-ink-transparent.png"),
  ).href;
  const work = mkdtempSync(join(tmpdir(), "social-"));
  const pictures = readWeek(name).pieces.flatMap(
    (piece) => piece.pictures ?? [],
  );
  const unknown = only.filter(
    (file) => !pictures.some((picture) => picture.file === file),
  );
  if (unknown.length) fail(`No picture called ${unknown.join(", ")}`);
  mkdirSync(join(folder, "img"), { recursive: true });
  try {
    for (const picture of pictures) {
      if (only.length && !only.includes(picture.file)) continue;
      const [width, height] = SIZES[picture.size ?? "post"];
      const art = [picture.art ?? []].flat().map((one) => {
        const path = artPath(folder, one);
        if (!path) fail(`${picture.file}: no drawing ${one}`);
        return pathToFileURL(path).href;
      });
      const page = join(work, `${picture.file}.html`);
      const shot = join(work, `${picture.file}.png`);
      writeFileSync(page, picturePage({ ...picture, art }, wordmark));
      execFileSync(
        CHROME,
        [
          "--headless=new",
          `--user-data-dir=${join(work, "profile")}`,
          "--allow-file-access-from-files",
          "--hide-scrollbars",
          "--force-device-scale-factor=1",
          // Chrome's headless window keeps a strip for itself, so ask for more and crop.
          `--window-size=${width},${height + 200}`,
          "--virtual-time-budget=8000",
          `--screenshot=${shot}`,
          pathToFileURL(page).href,
        ],
        { stdio: "ignore", timeout: 60_000 },
      );
      await sharp(shot)
        .extract({ left: 0, top: 0, width, height })
        .flatten({ background: "#FFFDF7" })
        .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
        .toFile(join(folder, `img/${picture.file}.jpg`));
      console.log(`img/${picture.file}.jpg  ${width}×${height}`);
    }
    const drawn = pictures.filter((picture) =>
      existsSync(join(folder, `img/${picture.file}.jpg`)),
    );
    const tiles = await Promise.all(
      drawn.map(async (picture, i) => ({
        input: await sharp(join(folder, `img/${picture.file}.jpg`))
          .resize(480, 600, { fit: "contain", background: "#999" })
          .toBuffer(),
        left: (i % 4) * 490,
        top: Math.floor(i / 4) * 610,
      })),
    );
    if (tiles.length)
      await sharp({
        create: {
          width: Math.min(tiles.length, 4) * 490,
          height: Math.ceil(tiles.length / 4) * 610,
          channels: 3,
          background: "#999",
        },
      })
        .composite(tiles)
        .jpeg()
        .toFile(join(folder, "sheet.jpg"));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function live(name, slug) {
  const week = readWeek(name);
  if (slug !== "site" && !week.pieces.some((piece) => piece.source === slug))
    fail(`No piece in ${name} comes from ${slug}`);
  week.liveChecked = {
    ...week.liveChecked,
    [slug]: new Date().toISOString().slice(0, 10),
  };
  saveWeek(name, week);
  console.log(`${slug}: seen on the live site`);
}

function approve(name, ids) {
  if (!ids.length) fail("Name the pieces the owner said yes to.");
  const folder = weekFolder(name);
  const week = readWeek(name);
  for (const id of ids) {
    const piece = week.pieces.find((one) => one.id === id);
    if (!piece) fail(`No piece ${id}`);
    const seen = isLesson(piece.source) ? piece.source : "site";
    if (!isSeenLately(week.liveChecked?.[seen]))
      fail(
        `${id}: not seen on the live site in the last ${LIVE_CHECK_DAYS} days. See on kidlearn.net, as a parent would, that what it promises is there. Then run "live ${name} ${seen}".`,
      );
    const { approvedHash, ...fresh } = piece;
    const problems = [
      ...checkPiece(folder, fresh),
      ...approvalProblems(folder, fresh),
    ];
    if (problems.length)
      fail(`${id} cannot be approved:\n- ${problems.join("\n- ")}`);
    piece.status = "approved";
    piece.approvedAt = new Date().toISOString();
    piece.approvedHash = fingerprint(folder, piece);
  }
  saveWeek(name, week);
  console.log(`Approved: ${ids.join(", ")}`);
}

function posted(name, [id, channel, where]) {
  const week = readWeek(name);
  const piece = week.pieces.find((one) => one.id === id);
  if (!piece) fail(`No piece ${id}`);
  if (!piece.channels.includes(channel))
    fail(
      `${id} is not for ${channel}; its channels: ${piece.channels.join(", ")}`,
    );
  if (!where) fail("Give the post's address, or the word scheduled.");
  if (piece.approvedHash !== fingerprint(weekFolder(name), piece))
    fail(`${id} is not approved as it is now.`);
  piece.posted = { ...piece.posted, [channel]: where };
  const places = piece.channels.map((one) => piece.posted[one]);
  if (places.every(Boolean))
    piece.status = places.includes("scheduled") ? "scheduled" : "posted";
  saveWeek(name, week);
  console.log(
    `${id}: ${piece.status}; ${piece.channels.map((one) => `${one} ${piece.posted[one] ?? "not yet"}`).join(", ")}`,
  );
}

function status() {
  const names = weekNames();
  if (!names.length) console.log("No weeks made yet.");
  for (const name of names) {
    const folder = weekFolder(name);
    console.log(`\n${name}`);
    for (const piece of readWeek(name).pieces) {
      const problems = checkPiece(folder, piece).length;
      const note = problems ? `  (${problems} to fix)` : "";
      console.log(
        `  ${piece.publishAt?.slice(0, 16)}  ${(piece.status ?? "draft").padEnd(9)} ${piece.id}  [${piece.channels?.join(", ")}]${note}`,
      );
    }
  }
  const month = new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 7);
  console.log(
    `\nFacebook links planned in ${month}: ${facebookLinksIn(month)} of ${MONTHLY_FACEBOOK_LINKS}`,
  );
}

const [command, name, ...rest] = process.argv.slice(2);
if (command === "status") status();
else if (command === "render") await render(name, rest);
else if (command === "check") process.exitCode = check(name) ? 0 : 1;
else if (command === "live") live(name, rest[0]);
else if (command === "approve") approve(name, rest);
else if (command === "posted") posted(name, rest);
else
  fail(
    "Usage: node .claude/skills/social-media/social.mjs status | render <week> [picture...] | check <week> | live <week> <slug|site> | approve <week> <id...> | posted <week> <id> <channel> <url|scheduled>",
  );
