import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import {
  exampleLesson,
  exampleStory,
  writeDraft,
} from "../../shared/testing/content-drafts.js";
import {
  createChild,
  createCurriculum,
  createParent,
} from "../../shared/testing/factories.js";
import type { LessonDraft } from "./draft-schema.js";
import { DraftProblems, loadContent } from "./load-content.js";
import type { UploadImage } from "./local-images.js";

const upload = vi.fn<UploadImage>(({ publicId }) =>
  Promise.resolve(
    `https://res.cloudinary.com/test-cloud/image/upload/v1/${publicId}.png`,
  ),
);

beforeEach(async () => {
  upload.mockClear();
  await createCurriculum("published", {
    subject: { slug: "mathematics" },
    topic: { slug: "math-numbers" },
    lesson: { slug: "already-here", sortOrder: 4 },
  });
});

function load(draft: unknown, isReplacing = true) {
  return loadContent(writeDraft(draft), { upload, isReplacing });
}

async function problemsOf(draft: unknown): Promise<readonly string[]> {
  try {
    await load(draft);
  } catch (error) {
    if (error instanceof DraftProblems) return error.problems;
    throw error;
  }
  return [];
}

function readLesson(id: string) {
  return prisma.lesson.findUniqueOrThrow({
    where: { id },
    include: {
      translations: true,
      activity: true,
      quiz: { include: { questions: { orderBy: { sortOrder: "asc" } } } },
    },
  });
}

async function answerQuestion(questionId: string) {
  const child = await createChild((await createParent()).id);
  await prisma.quizResponse.create({
    data: { childId: child.id, questionId, answer: {}, isCorrect: true },
  });
}

const withoutQuestion = (draft: LessonDraft, index: number): LessonDraft => ({
  ...draft,
  quiz: draft.quiz.filter((_, at) => at !== index),
});

describe("loading a lesson", () => {
  it("saves the lesson, its activity and its quiz as drafts, last in the topic", async () => {
    const result = await load(exampleLesson());
    const lesson = await readLesson(result.id);

    expect(result).toMatchObject({ kind: "lesson", isCreated: true });
    expect(lesson).toMatchObject({
      slug: "example-count-to-five",
      status: "draft",
      sortOrder: 5,
      updatedBy: null,
      explainer: exampleLesson().explainer,
      activity: { status: "draft", type: "match" },
      quiz: { status: "draft" },
    });
    expect(lesson.translations).toHaveLength(2);
    expect(lesson.quiz?.questions.map((one) => one.definition)).toEqual(
      exampleLesson().quiz,
    );
  });

  it("updates the same draft when the file is loaded again", async () => {
    const first = await load(exampleLesson());
    const before = await readLesson(first.id);
    const [opening, ...others] = exampleLesson().quiz;
    if (opening === undefined) throw new Error("the example has questions");

    const second = await load({
      ...exampleLesson(),
      title: "Counting to five",
      // Moved to the end, so every position changes while every question stays.
      quiz: [...others, opening],
    });
    const after = await readLesson(second.id);

    expect(second).toMatchObject({ id: first.id, isCreated: false });
    expect(after).toMatchObject({
      title: "Counting to five",
      activityId: before.activityId,
      quizId: before.quizId,
    });
    const [openingRow, ...otherRows] = before.quiz?.questions ?? [];
    expect(after.quiz?.questions.map((one) => one.id)).toEqual(
      [...otherRows, openingRow].map((one) => one?.id),
    );
    expect(await prisma.quiz.count()).toBe(1);
    expect(await prisma.activity.count()).toBe(1);
  });

  it("refuses to replace a draft it was not told to", async () => {
    const { id } = await load(exampleLesson());

    await expect(
      load({ ...exampleLesson(), title: "Another" }, false),
    ).rejects.toThrow(/already here/);
    expect((await readLesson(id)).title).toBe("Count to five");
  });

  it("keeps an answered question's row when the question is reworded", async () => {
    const nine = {
      ...exampleLesson(),
      quiz: [...exampleLesson().quiz, ...exampleLesson().quiz.slice(0, 1)],
    };
    const { id } = await load(nine);
    const answered = (await readLesson(id)).quiz?.questions[1];
    if (answered === undefined) throw new Error("the quiz has questions");
    await answerQuestion(answered.id);

    const reworded = exampleLesson();
    const question = reworded.quiz[1];
    if (question === undefined) throw new Error("the example has questions");
    question.prompt = { en: "Count these dots. ● ●", bn: "ফোঁটাগুলো গোনো। ● ●" };
    await load(reworded);

    expect((await readLesson(id)).quiz?.questions[1]).toMatchObject({
      id: answered.id,
      definition: { prompt: { en: "Count these dots. ● ●" } },
    });
    expect(await prisma.quizResponse.count()).toBe(1);
  });

  it("refuses to drop a question a child has answered, and changes nothing", async () => {
    const nine = {
      ...exampleLesson(),
      quiz: [...exampleLesson().quiz, ...exampleLesson().quiz.slice(0, 1)],
    };
    const { id } = await load(nine);
    for (const question of (await readLesson(id)).quiz?.questions ?? []) {
      await answerQuestion(question.id);
    }

    expect(
      await problemsOf({ ...withoutQuestion(nine, 8), title: "Shorter" }),
    ).toEqual([expect.stringContaining("already answered")]);
    expect((await readLesson(id)).title).toBe("Count to five");
  });

  it("refuses to overwrite a published lesson", async () => {
    const { id } = await load(exampleLesson());
    await prisma.lesson.update({
      where: { id },
      data: { status: "published" },
    });

    expect(await problemsOf(exampleLesson())).toEqual([
      expect.stringContaining("the lesson is published"),
    ]);
  });

  async function publishParts(id: string) {
    const { activityId, quizId } = await readLesson(id);
    const data = { status: "published" as const };
    await prisma.activity.update({ where: { id: activityId ?? "" }, data });
    await prisma.quiz.update({ where: { id: quizId ?? "" }, data });
  }

  it("refuses to change a published activity or quiz", async () => {
    const draft = exampleLesson();
    const { id } = await load(draft);
    await publishParts(id);
    const before = await readLesson(id);

    expect(
      await problemsOf({
        ...draft,
        activity: {
          ...draft.activity,
          instruction: { en: "Do it again.", bn: "আবার করো।" },
        },
        quiz: [...draft.quiz].reverse(),
      }),
    ).toEqual([
      expect.stringContaining("its activity is published"),
      expect.stringContaining("its quiz is published"),
    ]);
    expect(await problemsOf({ ...draft, title: "Another title" })).toEqual([
      expect.stringContaining("its quiz is published"),
    ]);
    expect(await readLesson(id)).toEqual(before);
  });

  it("changes a draft lesson's cards beside a published activity and quiz the file leaves alone", async () => {
    const draft = exampleLesson();
    const { id } = await load(draft);
    await publishParts(id);
    const before = await readLesson(id);
    const [first, ...rest] = draft.explainer.cards;
    if (!first) throw new Error("example card missing");
    const title = { en: "A new title", bn: "নতুন শিরোনাম" };

    await load({
      ...draft,
      explainer: { ...draft.explainer, cards: [{ ...first, title }, ...rest] },
    });

    const after = await readLesson(id);
    expect(after.explainer).toMatchObject({ cards: [{ title }, ...rest] });
    expect(after.status).toBe("draft");
    expect(after.activity).toEqual(before.activity);
    expect(after.quiz).toEqual(before.quiz);
  });

  it("gives the lesson its own activity rather than change one another lesson shares", async () => {
    const { id } = await load(exampleLesson());
    const { activityId } = await readLesson(id);
    await prisma.lesson.updateMany({
      where: { slug: "already-here" },
      data: { activityId },
    });

    await load(exampleLesson());

    expect((await readLesson(id)).activityId).not.toBe(activityId);
  });

  it("refuses a file that still names a world", async () => {
    for (const draft of [exampleLesson(), exampleStory()]) {
      expect(await problemsOf({ ...draft, world: "ocean" })).toEqual([
        expect.stringContaining("'world'"),
      ]);
    }
  });

  it("names a topic or class that does not exist here", async () => {
    expect(await problemsOf({ ...exampleLesson(), topic: "shapes" })).toEqual([
      'topic: there is no topic "shapes" in "mathematics"',
    ]);

    expect(
      await problemsOf({
        ...exampleLesson(),
        gradeLevels: ["CLASS_1", "CLASS_2"],
      }),
    ).toEqual([
      expect.stringContaining('topic "math-numbers" is not for CLASS_2'),
      expect.stringContaining('subject "mathematics" is not for CLASS_2'),
    ]);
  });
});

describe("pictures", () => {
  function draftWithPicture(content: string, name = "crab.png") {
    const lesson = exampleLesson();
    const file = writeDraft({
      ...lesson,
      explainer: {
        ...lesson.explainer,
        cards: lesson.explainer.cards.map((card, index) =>
          index === 3
            ? {
                ...card,
                image: {
                  kind: "image",
                  url: name,
                  alt: { en: "A crab", bn: "একটি কাঁকড়া" },
                },
              }
            : card,
        ),
      },
    });
    writeFileSync(join(dirname(file), "crab.png"), content);
    return file;
  }

  it("uploads a local picture once, however often the file is loaded", async () => {
    const { id } = await loadContent(draftWithPicture("same"), { upload });
    await loadContent(draftWithPicture("same"), { upload, isReplacing: true });

    expect(upload).toHaveBeenCalledTimes(1);
    const [asset, ...others] = await prisma.mediaAsset.findMany();
    expect(others).toEqual([]);
    expect((await readLesson(id)).explainer).toMatchObject({
      cards: [{}, {}, {}, { image: { url: asset?.url } }],
    });
  });

  it("uploads nothing when the lesson could not be saved anyway", async () => {
    await prisma.topic.updateMany({ data: { slug: "renamed" } });

    await expect(
      loadContent(draftWithPicture("any"), { upload }),
    ).rejects.toBeInstanceOf(DraftProblems);
    expect(upload).not.toHaveBeenCalled();
  });

  it("names a picture that is missing", async () => {
    await expect(
      loadContent(draftWithPicture("any", "whale.png"), { upload }),
    ).rejects.toThrow(/cards\.3\.image\.url: no such file/);
  });

  it("refuses a link the media library does not hold", async () => {
    await expect(
      loadContent(draftWithPicture("any", "https://example.com/crab.png"), {
        upload,
      }),
    ).rejects.toThrow(/not in the media library/);
  });
});

describe("loading a story", () => {
  it("saves the pages in order, and follows the file when it changes", async () => {
    const file = writeDraft({ ...exampleStory(), cover: "cover.png" });
    writeFileSync(join(dirname(file), "cover.png"), "cover");
    const { id } = await loadContent(file, { upload });

    const longer = exampleStory();
    longer.pages.push({ text: { en: "The end.", bn: "শেষ।" } });
    await load(longer);
    await load(exampleStory());

    const story = await prisma.story.findUniqueOrThrow({
      where: { id },
      include: {
        translations: true,
        pages: {
          orderBy: { sortOrder: "asc" },
          include: { translations: { where: { language: "bn" } } },
        },
      },
    });
    expect(story).toMatchObject({ status: "draft", coverAssetId: null });
    expect(story.translations).toHaveLength(2);
    expect(story.pages.map((page) => page.sortOrder)).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
    expect(story.pages.map((page) => page.translations[0]?.text)).toEqual(
      exampleStory().pages.map((page) => page.text.bn),
    );
  });

  it("refuses to overwrite a published story", async () => {
    const { id } = await load(exampleStory());
    await prisma.story.update({
      where: { id },
      data: { status: "published" },
    });

    expect(await problemsOf(exampleStory())).toEqual([
      expect.stringContaining("the story is published"),
    ]);
  });
});

describe("narration recorded for text the file then changes", () => {
  const TIMINGS = [{ start: 0, end: 4 }];

  async function addClip(name: string) {
    const { id } = await prisma.mediaAsset.create({
      data: {
        kind: "audio",
        url: `https://res.cloudinary.com/test-cloud/video/upload/v1/${name}.mp3`,
      },
    });
    return id;
  }

  /** A loaded story whose every English line has been narrated by hand. */
  async function narratedStory() {
    const draft = exampleStory();
    const { id } = await load(draft);
    const clips = await Promise.all(
      draft.pages.map((_, index) => addClip(`page-${index + 1}`)),
    );
    for (const [index, narrationAudioAssetId] of clips.entries()) {
      await prisma.storyPageTranslation.updateMany({
        where: {
          language: "en",
          storyPage: { storyId: id, sortOrder: index + 1 },
        },
        data: { narrationAudioAssetId, narrationTimings: TIMINGS },
      });
    }
    const titleAudioAssetId = await addClip("title");
    const moralAudioAssetId = await addClip("moral");
    await prisma.storyTranslation.updateMany({
      where: { storyId: id, language: "en" },
      data: { titleAudioAssetId, moralAudioAssetId },
    });
    return { draft, id, clips, titleAudioAssetId, moralAudioAssetId };
  }

  function englishPages(storyId: string) {
    return prisma.storyPageTranslation.findMany({
      where: { language: "en", storyPage: { storyId } },
      orderBy: { storyPage: { sortOrder: "asc" } },
      select: { narrationAudioAssetId: true, narrationTimings: true },
    });
  }

  const narrated = (narrationAudioAssetId: string | undefined) => ({
    narrationAudioAssetId,
    narrationTimings: TIMINGS,
  });
  const SILENT = { narrationAudioAssetId: null, narrationTimings: null };

  it("keeps every clip when the text is the same", async () => {
    const { draft, id, clips, ...story } = await narratedStory();

    const { silenced } = await load({ ...draft, theme: "Another theme" });

    expect(silenced).toEqual([]);
    expect(await englishPages(id)).toEqual(clips.map(narrated));
    expect(
      await prisma.storyTranslation.findFirst({
        where: { storyId: id, language: "en" },
      }),
    ).toMatchObject(story);
  });

  it("drops the clip and timings of a reworded page only, and says which", async () => {
    const { draft, id, clips } = await narratedStory();
    const [first, ...others] = draft.pages;
    if (first === undefined) throw new Error("the example has pages");

    const { silenced } = await load({
      ...draft,
      pages: [
        { ...first, text: { ...first.text, en: "New words." } },
        ...others,
      ],
    });

    expect(silenced).toEqual(["page 1 (en)"]);
    expect(await englishPages(id)).toEqual([
      SILENT,
      ...clips.slice(1).map(narrated),
    ]);
  });

  it("moves a clip with its text when pages are reordered or added", async () => {
    const { draft, id, clips } = await narratedStory();
    const [first, second, ...others] = draft.pages;
    if (!first || !second) throw new Error("the example has pages");
    const added = { text: { en: "A new start.", bn: "নতুন শুরু।" } };

    const { silenced } = await load({
      ...draft,
      pages: [added, second, first, ...others],
    });

    expect(silenced).toEqual([]);
    expect(await englishPages(id)).toEqual([
      SILENT,
      narrated(clips[1]),
      narrated(clips[0]),
      ...clips.slice(2).map(narrated),
    ]);
  });

  it("drops the title's clip without touching the moral's", async () => {
    const { draft, id, moralAudioAssetId } = await narratedStory();

    const { silenced } = await load({
      ...draft,
      translations: {
        ...draft.translations,
        en: { ...draft.translations.en, title: "Another title" },
      },
    });

    expect(silenced).toEqual(["title (en)"]);
    expect(
      await prisma.storyTranslation.findFirst({
        where: { storyId: id, language: "en" },
      }),
    ).toMatchObject({ titleAudioAssetId: null, moralAudioAssetId });
  });

  it("drops a lesson's intro clip once the intro is reworded", async () => {
    const draft = exampleLesson();
    const { id } = await load(draft);
    const introAudioAssetId = await addClip("intro");
    await prisma.lessonTranslation.updateMany({
      where: { lessonId: id },
      data: { introAudioAssetId },
    });

    expect((await load(draft)).silenced).toEqual([]);
    const { silenced } = await load({
      ...draft,
      translations: {
        ...draft.translations,
        en: { ...draft.translations.en, introScript: "Let us count again!" },
      },
    });

    expect(silenced).toEqual(["intro (en)"]);
    const { translations } = await readLesson(id);
    expect(
      Object.fromEntries(
        translations.map((one) => [one.language, one.introAudioAssetId]),
      ),
    ).toEqual({ en: null, bn: introAudioAssetId });
  });
});

describe("taking published content back to draft", () => {
  const loadToDraft = (draft: unknown) =>
    loadContent(writeDraft(draft), { upload, isUnpublishing: true });
  const published = { status: "published" as const };

  it("loads a changed story over the published one, as a draft", async () => {
    const { id } = await load(exampleStory());
    await prisma.story.update({ where: { id }, data: published });

    await loadToDraft({ ...exampleStory(), title: "A new title" });

    expect(
      await prisma.story.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ title: "A new title", status: "draft" });
  });

  it("takes back a lesson and only the parts the file changes", async () => {
    const draft = exampleLesson();
    const { id } = await load(draft);
    const { activityId, quizId } = await readLesson(id);
    await prisma.lesson.update({ where: { id }, data: published });
    await prisma.activity.update({
      where: { id: activityId ?? "" },
      data: published,
    });
    await prisma.quiz.update({ where: { id: quizId ?? "" }, data: published });

    await loadToDraft({
      ...draft,
      activity: {
        ...draft.activity,
        instruction: { en: "Do it again.", bn: "আবার করো।" },
      },
    });

    expect(await readLesson(id)).toMatchObject({
      status: "draft",
      activity: { id: activityId, status: "draft" },
      quiz: { id: quizId, status: "published" },
    });
  });

  it("leaves the story published when the file is wrong", async () => {
    const { id } = await load(exampleStory());
    await prisma.story.update({ where: { id }, data: published });

    await expect(loadToDraft({ ...exampleStory(), pages: [] })).rejects.toThrow(
      DraftProblems,
    );
    expect(
      await prisma.story.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject(published);
  });

  it("still asks before overwriting a draft", async () => {
    await load(exampleStory());

    await expect(loadToDraft(exampleStory())).rejects.toThrow(/already here/);
  });
});
