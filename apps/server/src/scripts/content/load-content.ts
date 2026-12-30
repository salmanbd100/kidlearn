import { readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
  type ContentStatus,
  type GradeLevel,
  type Language,
  Prisma,
} from "@kidlearn/db";
import {
  LOCALES,
  type QuizQuestionDefinition,
  readQuizQuestion,
} from "@kidlearn/types";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { collectAssetUrls } from "../../modules/content/content-status.service.js";
import { assertLocalDatabase } from "./database.js";
import {
  type ContentDraft,
  checkDraft,
  type LessonDraft,
  type StoryDraft,
} from "./draft-schema.js";
import {
  locateImages,
  replaceStrings,
  type UploadImage,
  uploadImages,
  uploadToCloudinary,
} from "./local-images.js";
import { addWaiting } from "./waiting-list.js";

/** Everything wrong with a file, at once: fixing one problem per run would take as many runs as problems. */
export class DraftProblems extends Error {
  constructor(readonly problems: readonly string[]) {
    super(problems.join("\n"));
    this.name = "DraftProblems";
  }
}

export interface LoadResult {
  kind: ContentDraft["kind"];
  id: string;
  slug: string;
  isCreated: boolean;
  /** Children could see it until this load took it back to draft. */
  wasPublished: boolean;
  /** Narration taken off because its text is no longer in the file, such as `page 2 (bn)`. */
  silenced: string[];
}

type Tx = Prisma.TransactionClient;

export interface LoadOptions {
  upload?: UploadImage;
  /** Without it an existing draft is refused: it may hold edits made in the admin panel, or be somebody else's. */
  isReplacing?: boolean;
  /** Takes published content back to draft in the same write, so a load that fails leaves it published. */
  isUnpublishing?: boolean;
}

type ResolvedOptions = Required<Omit<LoadOptions, "upload">>;

export async function loadContent(
  file: string,
  {
    upload = uploadToCloudinary,
    isReplacing = false,
    isUnpublishing = false,
  }: LoadOptions = {},
): Promise<LoadResult> {
  const options = { isReplacing, isUnpublishing };
  const located = locateImages(readJson(file), dirname(file));
  const checked = checkDraft(located.value);
  const problems = [
    ...located.problems,
    ...(checked.ok ? [] : checked.problems),
  ];
  if (!checked.ok || problems.length > 0) throw new DraftProblems(problems);

  const { draft } = checked;
  // The same read runs again inside the write. This one is so that a doomed load uploads nothing.
  await (draft.kind === "lesson"
    ? resolveLesson(draft, prisma, options)
    : resolveStory(draft, prisma, options));
  await assertPicturesKnown(draft, new Set(located.images.keys()));

  const ready = replaceStrings(
    draft,
    await uploadImages(located.images, upload),
  );
  return prisma.$transaction((tx) =>
    ready.kind === "lesson"
      ? saveLesson(ready, tx, options)
      : saveStory(ready, tx, options),
  );
}

function readJson(file: string): unknown {
  const text = readFileSync(file, "utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new DraftProblems([
      `(file): not valid JSON — ${error instanceof Error ? error.message : String(error)}`,
    ]);
  }
}

/** Publishing would refuse these later (`UNREGISTERED_ASSET`); better to hear it now. */
async function assertPicturesKnown(
  draft: ContentDraft,
  pending: ReadonlySet<string>,
): Promise<void> {
  const urls = collectAssetUrls(draft);
  if (draft.kind === "story") {
    for (const url of [draft.cover, ...draft.pages.map((one) => one.picture)]) {
      if (url !== undefined) urls.add(url);
    }
  }
  const remote = [...urls].filter((url) => !pending.has(url));
  const known = await prisma.mediaAsset.findMany({
    where: { url: { in: remote } },
    select: { url: true },
  });
  const knownUrls = new Set(known.map((asset) => asset.url));
  const unknown = remote.filter((url) => !knownUrls.has(url));
  if (unknown.length > 0) {
    throw new DraftProblems(
      unknown.map(
        (url) =>
          `${url}: not in the media library — give the path of a picture on this computer instead`,
      ),
    );
  }
}

function findStatusProblems(
  rows: readonly { label: string; status: ContentStatus | undefined }[],
  isUnpublishing: boolean,
): string[] {
  return rows.flatMap(({ label, status }) =>
    status === undefined || status === "draft" || isUnpublishing
      ? []
      : [
          `${label} is ${status}, not a draft — add --to-draft to take it back to draft and load this file`,
        ],
  );
}

function findReplaceProblems(
  slug: string,
  status: ContentStatus | undefined,
  isReplacing: boolean,
): string[] {
  return status !== "draft" || isReplacing
    ? []
    : [
        `slug: a draft called "${slug}" is already here — choose another slug, or add --replace to overwrite it, edits made in the admin panel included`,
      ];
}

function findGradeProblems(
  label: string,
  wanted: readonly GradeLevel[],
  offered: readonly GradeLevel[],
): string[] {
  const missing = wanted.filter((grade) => !offered.includes(grade));
  return missing.length === 0
    ? []
    : [
        `gradeLevels: ${label} is not for ${missing.join(", ")}, so no child in that class would see this`,
      ];
}

async function resolveLesson(
  draft: LessonDraft,
  tx: Pick<Tx, "topic" | "lesson">,
  options: ResolvedOptions,
) {
  const topic = await tx.topic.findFirst({
    where: { slug: draft.topic, subject: { slug: draft.subject } },
    include: { subject: { select: { gradeLevels: true } } },
  });
  if (!topic) {
    throw new DraftProblems([
      `topic: there is no topic "${draft.topic}" in "${draft.subject}"`,
    ]);
  }

  const existing = await tx.lesson.findUnique({
    where: { topicId_slug: { topicId: topic.id, slug: draft.slug } },
    include: {
      translations: true,
      activity: {
        select: {
          status: true,
          definition: true,
          _count: { select: { lessons: true } },
        },
      },
      quiz: {
        select: {
          status: true,
          title: true,
          questions: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              definition: true,
              _count: { select: { responses: true } },
            },
          },
        },
      },
    },
  });
  // An activity other lessons share is left alone, so its status does not matter here.
  const isActivityOwn = existing?.activity?._count.lessons === 1;
  // Published and the same as the file: nothing to write, so there is no reason to take it from children first.
  const isActivityKept =
    isActivityOwn &&
    existing?.activity?.status === "published" &&
    isDeepStrictEqual(existing.activity.definition, draft.activity);
  const isQuizKept =
    existing?.quiz?.status === "published" &&
    existing.quiz.title === draft.title &&
    isDeepStrictEqual(
      existing.quiz.questions.map(({ definition }) => definition),
      draft.quiz,
    );

  const problems = [
    ...findGradeProblems(
      `topic "${draft.topic}"`,
      draft.gradeLevels,
      topic.gradeLevels,
    ),
    ...findGradeProblems(
      `subject "${draft.subject}"`,
      draft.gradeLevels,
      topic.subject.gradeLevels,
    ),
    ...findStatusProblems(
      [
        { label: "the lesson", status: existing?.status },
        {
          label: "its activity",
          status:
            isActivityOwn && !isActivityKept
              ? existing?.activity?.status
              : undefined,
        },
        {
          label: "its quiz",
          status: isQuizKept ? undefined : existing?.quiz?.status,
        },
      ],
      options.isUnpublishing,
    ),
    ...findReplaceProblems(draft.slug, existing?.status, options.isReplacing),
  ];
  if (problems.length > 0) throw new DraftProblems(problems);

  return { topic, existing, isActivityOwn, isActivityKept, isQuizKept };
}

async function saveLesson(
  draft: LessonDraft,
  tx: Tx,
  options: ResolvedOptions,
): Promise<LoadResult> {
  const { topic, existing, isActivityOwn, isActivityKept, isQuizKept } =
    await resolveLesson(draft, tx, options);

  const activityData = {
    type: draft.activity.type,
    definition: draft.activity,
    schemaVersion: draft.activity.schemaVersion,
    status: "draft" as const,
  };
  const saveActivity = async () => {
    const { id } =
      isActivityOwn && existing?.activityId
        ? await tx.activity.update({
            where: { id: existing.activityId },
            data: activityData,
          })
        : await tx.activity.create({ data: activityData });
    return id;
  };
  const activityId = isActivityKept
    ? existing?.activityId
    : await saveActivity();

  const saveQuiz = async () => {
    const quiz = existing?.quizId
      ? await tx.quiz.update({
          where: { id: existing.quizId },
          data: { title: draft.title, status: "draft" },
        })
      : await tx.quiz.create({ data: { title: draft.title } });
    await saveQuestions(
      quiz.id,
      draft.quiz,
      existing?.quiz?.questions ?? [],
      tx,
    );
    return quiz.id;
  };
  const quizId = isQuizKept ? existing?.quizId : await saveQuiz();

  const data = {
    title: draft.title,
    gradeLevels: draft.gradeLevels,
    conceptsIntroduced: draft.conceptsIntroduced ?? [],
    explainer: draft.explainer,
    explainerSchemaVersion: draft.explainer.schemaVersion,
    activityId,
    quizId,
    status: "draft" as const,
    // Null reads as "a script" in the admin panel: nobody edited this by hand.
    updatedBy: null,
  };
  const lesson = existing
    ? await tx.lesson.update({ where: { id: existing.id }, data })
    : await tx.lesson.create({
        data: {
          ...data,
          topicId: topic.id,
          slug: draft.slug,
          sortOrder: await nextLessonPosition(topic.id, tx),
        },
      });

  const silenced: string[] = [];
  for (const language of LOCALES) {
    const text = draft.translations[language];
    const before = existing?.translations.find(
      (one) => one.language === language,
    );
    const isIntroStale =
      before !== undefined && before.introScript !== text.introScript;
    if (isIntroStale && before.introAudioAssetId !== null) {
      silenced.push(`intro (${language})`);
    }
    await tx.lessonTranslation.upsert({
      where: { lessonId_language: { lessonId: lesson.id, language } },
      create: { lessonId: lesson.id, language, ...text },
      update: { ...text, ...(isIntroStale && { introAudioAssetId: null }) },
    });
  }

  return {
    kind: "lesson",
    id: lesson.id,
    slug: lesson.slug,
    isCreated: existing === null,
    wasPublished: existing?.status === "published",
    silenced,
  };
}

async function nextLessonPosition(topicId: string, tx: Tx): Promise<number> {
  const last = await tx.lesson.findFirst({
    where: { topicId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return last === null ? 0 : last.sortOrder + 1;
}

interface StoredQuestion {
  id: string;
  definition: Prisma.JsonValue;
  _count: { responses: number };
}

/**
 * A question that kept its format and English prompt keeps its row, so the answers children gave stay with the
 * question they answered. A reworded one takes over a row left spare, in order.
 */
async function saveQuestions(
  quizId: string,
  questions: readonly QuizQuestionDefinition[],
  stored: readonly StoredQuestion[],
  tx: Tx,
): Promise<void> {
  const spare = [...stored];
  const takeSpare = (matches: (one: StoredQuestion) => boolean) => {
    const index = spare.findIndex(matches);
    return index === -1 ? undefined : spare.splice(index, 1)[0]?.id;
  };

  const kept = questions.map((question) =>
    takeSpare((one) => questionKey(one.definition) === questionKey(question)),
  );
  const ids = kept.map(
    (id) =>
      id ??
      takeSpare((one) => one._count.responses > 0) ??
      takeSpare(() => true),
  );

  const answered = spare.filter((one) => one._count.responses > 0).length;
  if (answered > 0) {
    throw new DraftProblems([
      `quiz: this version has fewer questions than children have already answered, so ${answered} answered question(s) would be lost — keep at least as many`,
    ]);
  }
  await tx.quizQuestion.deleteMany({
    where: { id: { in: spare.map((one) => one.id) } },
  });

  // Out of the way first: `(quizId, sortOrder)` is unique, and rows may swap places.
  for (const [index, id] of ids.entries()) {
    if (id === undefined) continue;
    await tx.quizQuestion.update({
      where: { id },
      data: { sortOrder: -1 - index },
    });
  }
  for (const [index, definition] of questions.entries()) {
    const data = {
      format: definition.type,
      definition,
      schemaVersion: definition.schemaVersion,
      sortOrder: index,
    };
    const id = ids[index];
    if (id === undefined) {
      await tx.quizQuestion.create({ data: { ...data, quizId } });
    } else {
      await tx.quizQuestion.update({ where: { id }, data });
    }
  }
}

function questionKey(definition: unknown): string | null {
  const parsed = readQuizQuestion(definition);
  return parsed.success ? `${parsed.data.type}|${parsed.data.prompt.en}` : null;
}

async function resolveStory(
  draft: StoryDraft,
  tx: Pick<Tx, "story">,
  options: ResolvedOptions,
) {
  const existing = await tx.story.findUnique({
    where: { slug: draft.slug },
    include: {
      translations: true,
      pages: {
        orderBy: { sortOrder: "asc" },
        include: { translations: true },
      },
    },
  });
  const problems = [
    ...findStatusProblems(
      [{ label: "the story", status: existing?.status }],
      options.isUnpublishing,
    ),
    ...findReplaceProblems(draft.slug, existing?.status, options.isReplacing),
  ];
  if (problems.length > 0) throw new DraftProblems(problems);
  return existing;
}

async function saveStory(
  draft: StoryDraft,
  tx: Tx,
  options: ResolvedOptions,
): Promise<LoadResult> {
  const existing = await resolveStory(draft, tx, options);
  const urls = [draft.cover, ...draft.pages.map((page) => page.picture)].filter(
    (url): url is string => url !== undefined,
  );
  const assets = await tx.mediaAsset.findMany({
    where: { url: { in: urls } },
    select: { id: true, url: true },
  });
  const assetIdOf = (url: string | undefined) =>
    assets.find((asset) => asset.url === url)?.id ?? null;

  const data = {
    title: draft.title,
    theme: draft.theme,
    gradeLevels: draft.gradeLevels,
    coverAssetId: assetIdOf(draft.cover),
    quiz: draft.quiz ?? [],
    status: "draft" as const,
  };
  const story = existing
    ? await tx.story.update({ where: { id: existing.id }, data })
    : await tx.story.create({ data: { ...data, slug: draft.slug } });

  const silenced: string[] = [];
  for (const language of LOCALES) {
    const text = draft.translations[language];
    const before = existing?.translations.find(
      (one) => one.language === language,
    );
    const isTitleStale = before !== undefined && before.title !== text.title;
    const isMoralStale = before !== undefined && before.moral !== text.moral;
    if (isTitleStale && before.titleAudioAssetId !== null) {
      silenced.push(`title (${language})`);
    }
    if (isMoralStale && before.moralAudioAssetId !== null) {
      silenced.push(`moral (${language})`);
    }
    await tx.storyTranslation.upsert({
      where: { storyId_language: { storyId: story.id, language } },
      create: { storyId: story.id, language, ...text },
      update: {
        ...text,
        ...(isTitleStale && { titleAudioAssetId: null }),
        ...(isMoralStale && { moralAudioAssetId: null }),
      },
    });
  }
  const storedPages = existing?.pages ?? [];
  silenced.push(...findSilencedPages(storedPages, draft));

  await tx.storyPage.deleteMany({
    where: { storyId: story.id, sortOrder: { gt: draft.pages.length } },
  });
  for (const [index, page] of draft.pages.entries()) {
    const sortOrder = index + 1;
    const illustrationAssetId = assetIdOf(page.picture);
    const row = await tx.storyPage.upsert({
      where: { storyId_sortOrder: { storyId: story.id, sortOrder } },
      create: { storyId: story.id, sortOrder, illustrationAssetId },
      update: { illustrationAssetId },
    });
    for (const language of LOCALES) {
      const text = page.text[language];
      const data = {
        text,
        ...narrationOf(text, language, storedPages, sortOrder),
      };
      await tx.storyPageTranslation.upsert({
        where: { storyPageId_language: { storyPageId: row.id, language } },
        create: { storyPageId: row.id, language, ...data },
        update: data,
      });
    }
  }

  return {
    kind: "story",
    id: story.id,
    slug: story.slug,
    isCreated: existing === null,
    wasPublished: existing?.status === "published",
    silenced,
  };
}

type StoredPage = Prisma.StoryPageGetPayload<{
  include: { translations: true };
}>;

/** Pages are matched by position, so a clip follows its words: the same text on another page takes it along. */
function narrationOf(
  text: string,
  language: Language,
  stored: readonly StoredPage[],
  sortOrder: number,
) {
  const spoken = stored.flatMap((page) =>
    page.translations
      .filter((one) => one.language === language && one.text === text)
      .map((one) => ({ ...one, sortOrder: page.sortOrder })),
  );
  // A line repeated on several pages may have a clip for each.
  const match =
    spoken.find((one) => one.sortOrder === sortOrder) ??
    spoken.find((one) => one.narrationAudioAssetId !== null);
  return {
    narrationAudioAssetId: match?.narrationAudioAssetId ?? null,
    narrationTimings: match?.narrationTimings ?? Prisma.DbNull,
  };
}

function findSilencedPages(
  stored: readonly StoredPage[],
  draft: StoryDraft,
): string[] {
  return stored.flatMap((page) =>
    page.translations
      .filter(
        (one) =>
          one.narrationAudioAssetId !== null &&
          !draft.pages.some(({ text }) => text[one.language] === one.text),
      )
      .map((one) => `page ${page.sortOrder} (${one.language})`),
  );
}

function describeNextStep({ kind, id }: LoadResult): string {
  return kind === "lesson"
    ? `Read it in the admin panel under Curriculum, or play it at ${env.WEB_ORIGIN}/lesson/${id}?preview=1 (add &lang=bn for Bangla).`
    : "Read it in the admin panel under Stories.";
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isDirectRun) {
  const args = process.argv.slice(2).filter((argument) => argument !== "--");
  const isReplacing = args.includes("--replace");
  const isUnpublishing = args.includes("--to-draft");
  const files = args.filter(
    (argument) => argument !== "--replace" && argument !== "--to-draft",
  );
  try {
    if (files.length === 0) {
      throw new Error(
        "Usage: pnpm content:load [--replace] [--to-draft] <file.json> [more files]",
      );
    }
    assertLocalDatabase(env.DATABASE_URL);
    for (const file of files) {
      // pnpm runs this from apps/server; `INIT_CWD` is where the command was typed.
      const result = await loadContent(
        resolve(process.env.INIT_CWD ?? process.cwd(), file),
        { isReplacing, isUnpublishing },
      );
      if (result.wasPublished) addWaiting(result);
      if (result.silenced.length > 0) {
        console.warn(
          `Removed the narration of ${result.silenced.join(", ")} in "${result.slug}": the words changed.`,
        );
      }
      console.log(
        `${result.isCreated ? "Created" : "Updated"} ${result.kind} "${result.slug}" as a draft. ${describeNextStep(result)}${result.wasPublished ? " It was published before: once you have checked it, run pnpm content:publish." : ""}`,
      );
    }
  } catch (error) {
    if (error instanceof DraftProblems) {
      console.error("Nothing was saved. Fix these and load it again:");
      for (const problem of error.problems) console.error(`  - ${problem}`);
    } else {
      console.error(
        "Failed:",
        error instanceof Error ? error.message : String(error),
      );
    }
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
