import {
  AdminStoryListResponseSchema,
  AdminStoryResponseSchema,
} from "@kidlearn/types";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../app.js";
import { adminAuth } from "../../../config/auth.js";
import { prisma } from "../../../config/prisma.js";
import { assertContract } from "../../../openapi/assert-contract.js";
import { createSignedInAdmin } from "../../../shared/testing/factories.js";

const BASE = "/api/admin/content/stories";

const QUESTION = {
  schemaVersion: 1,
  type: "mcq",
  prompt: { en: "What did he share?", bn: "সে কী ভাগ করল?" },
  options: [
    { id: "option-1", text: { en: "A mango", bn: "আম" } },
    { id: "option-2", text: { en: "A nest", bn: "বাসা" } },
    { id: "option-3", text: { en: "A leaf", bn: "পাতা" } },
  ],
  correctOptionId: "option-1",
};

async function createStory(slug: string) {
  return prisma.story.create({
    data: {
      slug,
      title: `Title of ${slug}`,
      theme: "Sharing",
      gradeLevels: ["CLASS_1"],
      translations: {
        create: [
          { language: "en", title: "The Kind Crow", moral: "Share." },
          { language: "bn", title: "দয়ালু কাক" },
        ],
      },
      pages: {
        // Out of order, so the reading order can only come from `sortOrder`.
        create: [
          {
            sortOrder: 2,
            translations: { create: [{ language: "en", text: "Two." }] },
          },
          {
            sortOrder: 1,
            translations: {
              create: [
                { language: "en", text: "One." },
                { language: "bn", text: "এক।" },
              ],
            },
          },
        ],
      },
    },
  });
}

beforeEach(async () => {
  const admin = await createSignedInAdmin();
  // Only the fields the guards read, narrowing the deep better-auth return type.
  vi.spyOn(adminAuth.api, "getSession").mockResolvedValue({
    user: { id: admin.authUserId, email: admin.email, name: admin.name },
    session: {
      id: "session",
      userId: admin.authUserId,
      createdAt: new Date(),
    },
  } as unknown as Awaited<ReturnType<typeof adminAuth.api.getSession>>);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the admin story endpoints", () => {
  it("lists stories, drafts included", async () => {
    await createStory("kind-crow");

    const visible = await request(app).get(BASE);

    assertContract(
      AdminStoryListResponseSchema,
      visible.body,
      "GET /api/admin/content/stories",
    );
    expect(visible.body.data).toMatchObject([
      { slug: "kind-crow", pageCount: 2, status: "draft" },
    ]);
  });

  it("reads the pages in reading order, with an empty string for a missing translation", async () => {
    const story = await createStory("kind-crow");

    const res = await request(app).get(`${BASE}/${story.id}`);

    assertContract(
      AdminStoryResponseSchema,
      res.body,
      "GET /api/admin/content/stories/{id}",
    );
    expect(res.body.data.pages).toEqual([
      {
        id: expect.any(String),
        pageNumber: 1,
        illustrationAssetId: null,
        illustrationUrl: null,
        text: { en: "One.", bn: "এক।" },
      },
      {
        id: expect.any(String),
        pageNumber: 2,
        illustrationAssetId: null,
        illustrationUrl: null,
        text: { en: "Two.", bn: "" },
      },
    ]);
    expect(res.body.data.moral).toEqual({ en: "Share.", bn: "" });
  });

  it("publishes a draft and takes it back", async () => {
    const story = await createStory("kind-crow");
    await prisma.storyPage.createMany({
      data: [3, 4, 5, 6].map((sortOrder) => ({ storyId: story.id, sortOrder })),
    });
    const move = (to: string) =>
      request(app).post(`${BASE}/${story.id}/transition`).send({ to });

    const published = await move("published");

    expect(published.status).toBe(200);
    assertContract(
      AdminStoryResponseSchema,
      published.body,
      "POST /api/admin/content/stories/{id}/transition",
    );
    expect(published.body.data.status).toBe("published");
    expect((await move("published")).status).toBe(409);
    expect((await move("draft")).body.data.status).toBe("draft");
  });

  it("saves a quiz, replaces it whole and empties it", async () => {
    const story = await createStory("kind-crow");
    const save = (quiz: unknown) =>
      request(app).patch(`${BASE}/${story.id}`).send({ quiz });

    const saved = await save([QUESTION]);
    assertContract(
      AdminStoryResponseSchema,
      saved.body,
      "PATCH /api/admin/content/stories/{id}",
    );
    expect(saved.body.data.quiz).toEqual([QUESTION]);
    expect(saved.body.data.pages).toHaveLength(2);

    expect((await save([{ ...QUESTION, options: [] }])).status).toBe(400);
    expect((await save(Array(6).fill(QUESTION))).status).toBe(400);
    expect((await save([])).body.data.quiz).toEqual([]);
  });

  it("refuses to publish a quiz picture the library does not hold", async () => {
    const story = await createStory("kind-crow");
    await prisma.storyPage.createMany({
      data: [3, 4, 5, 6].map((sortOrder) => ({ storyId: story.id, sortOrder })),
    });
    const url = "https://example.com/crow.png";
    const [first, ...rest] = QUESTION.options;
    await prisma.story.update({
      where: { id: story.id },
      data: {
        quiz: [
          {
            ...QUESTION,
            options: [{ ...first, image: { kind: "image", url } }, ...rest],
          },
          QUESTION,
          QUESTION,
        ],
      },
    });
    const publish = () =>
      request(app)
        .post(`${BASE}/${story.id}/transition`)
        .send({ to: "published" });

    const refused = await publish();
    expect(refused.status).toBe(409);
    expect(refused.body.error.details).toMatchObject({
      code: "UNREGISTERED_ASSET",
      urls: [url],
    });

    await prisma.mediaAsset.create({ data: { url, kind: "image" } });
    expect((await publish()).status).toBe(200);
  });

  it("answers 404 for a story that does not exist", async () => {
    const id = "dddddddd-0000-4000-8000-000000000001";

    expect((await request(app).get(`${BASE}/${id}`)).status).toBe(404);
    expect(
      (
        await request(app)
          .post(`${BASE}/${id}/transition`)
          .send({ to: "published" })
      ).status,
    ).toBe(404);
  });

  it("refuses to publish a story with fewer than six pages", async () => {
    const story = await createStory("kind-crow");

    const res = await request(app)
      .post(`${BASE}/${story.id}/transition`)
      .send({ to: "published" });

    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual({
      code: "STORY_TOO_SHORT",
      pageCount: 2,
    });
  });

  it.each([
    [0, 200],
    [1, 409],
    [2, 409],
    [3, 200],
    [5, 200],
  ])(
    "given %i quiz questions, answers a publish with %i",
    async (questionCount, status) => {
      const story = await createStory("kind-crow");
      await prisma.story.update({
        where: { id: story.id },
        data: {
          quiz: Array.from({ length: questionCount }, () => QUESTION),
          pages: { create: [3, 4, 5, 6].map((sortOrder) => ({ sortOrder })) },
        },
      });

      const res = await request(app)
        .post(`${BASE}/${story.id}/transition`)
        .send({ to: "published" });

      expect(res.status).toBe(status);
      if (status === 409) {
        expect(res.body.error.details).toEqual({
          code: "STORY_QUIZ_TOO_SHORT",
          questionCount,
        });
      }
      const stored = await prisma.story.findUniqueOrThrow({
        where: { id: story.id },
      });
      expect(stored.status).toBe(status === 200 ? "published" : "draft");
    },
  );
});

const NEW_STORY = {
  slug: "ten-shells",
  theme: "Sharing",
  gradeLevels: ["CLASS_1"],
  title: { en: "Ten shells", bn: "দশটি ঝিনুক" },
  moral: { en: "Share.", bn: "ভাগ করো।" },
  pages: [
    { text: { en: "One.", bn: "এক।" } },
    { text: { en: "Two.", bn: "দুই।" } },
    { text: { en: "Three.", bn: "তিন।" } },
  ],
};

const post = (body: object) => request(app).post(BASE).send(body);
const patch = (id: string, body: object) =>
  request(app).patch(`${BASE}/${id}`).send(body);

function createAsset(kind: "image" | "audio", name: string) {
  return prisma.mediaAsset.create({
    data: { kind, url: `https://res.cloudinary.com/kidlearn/${name}` },
  });
}

describe("writing a story", () => {
  it("creates a draft with its pages in order and its pictures", async () => {
    const picture = await createAsset("image", "shell.png");

    const res = await post({
      ...NEW_STORY,
      coverAssetId: picture.id,
      pages: [
        { ...NEW_STORY.pages[0], illustrationAssetId: picture.id },
        NEW_STORY.pages[1],
      ],
    });

    expect(res.status).toBe(201);
    assertContract(
      AdminStoryResponseSchema,
      res.body,
      "POST /api/admin/content/stories",
    );
    expect(res.body.data).toMatchObject({
      status: "draft",
      title: "Ten shells",
      translations: NEW_STORY.title,
      moral: NEW_STORY.moral,
      coverImageUrl: picture.url,
      pages: [
        { pageNumber: 1, illustrationUrl: picture.url, text: { en: "One." } },
        { pageNumber: 2, illustrationUrl: null, text: { bn: "দুই।" } },
      ],
    });
  });

  it.each([
    ["a status", { status: "published" }],
    ["a missing Bangla title", { title: { en: "Ten shells" } }],
    ["blank text", { moral: { en: "  ", bn: "ভাগ করো।" } }],
    ["no class", { gradeLevels: [] }],
    ["no pages", { pages: [] }],
    ["nine pages", { pages: Array(9).fill(NEW_STORY.pages[0]) }],
  ])("refuses %s", async (_case, change) => {
    expect((await post({ ...NEW_STORY, ...change })).status).toBe(400);
    expect(await prisma.story.count()).toBe(0);
  });

  it("refuses a slug that is taken", async () => {
    await post(NEW_STORY);

    const res = await post(NEW_STORY);

    expect(res.status).toBe(409);
    expect(res.body.error.details.code).toBe("DUPLICATE_SLUG");
  });

  it("refuses a picture that is not an image in the library", async () => {
    const clip = await createAsset("audio", "clip.mp3");

    for (const coverAssetId of [
      clip.id,
      "dddddddd-0000-4000-8000-000000000001",
    ]) {
      expect((await post({ ...NEW_STORY, coverAssetId })).status).toBe(400);
    }
  });

  it("moves, adds and removes pages, and a moved page keeps the narration of unchanged text only", async () => {
    const { id, pages } = (await post(NEW_STORY)).body.data;
    const [first, second, third] = pages;
    const clip = await createAsset("audio", "three.mp3");
    const narration = {
      narrationAudioAssetId: clip.id,
      narrationTimings: [{ start: 0, end: 5, ms: 0 }],
    };
    await prisma.storyPageTranslation.updateMany({
      where: { storyPageId: third.id },
      data: narration,
    });

    const res = await patch(id, {
      pages: [
        { id: third.id, text: { en: "Three.", bn: "তিনটি।" } },
        { id: first.id, text: first.text },
        { text: { en: "New.", bn: "নতুন।" } },
      ],
    });

    expect(res.status).toBe(200);
    assertContract(
      AdminStoryResponseSchema,
      res.body,
      "PATCH /api/admin/content/stories/{id}",
    );
    expect(
      res.body.data.pages.map((page: { text: { en: string } }) => page.text.en),
    ).toEqual(["Three.", "One.", "New."]);
    expect(res.body.data.moral).toEqual(NEW_STORY.moral);
    expect(
      await prisma.storyPage.findUnique({ where: { id: second.id } }),
    ).toBeNull();

    const kept = await prisma.storyPageTranslation.findMany({
      where: { storyPageId: third.id },
      orderBy: { language: "asc" },
    });
    const byLanguage = Object.fromEntries(
      kept.map((one) => [one.language, one]),
    );
    expect(byLanguage.en).toMatchObject(narration);
    expect(byLanguage.bn).toMatchObject({
      narrationAudioAssetId: null,
      narrationTimings: null,
    });
  });

  it("drops the title or moral clip of the text that changed, and no other", async () => {
    const { id } = (await post(NEW_STORY)).body.data;
    const titleClip = await createAsset("audio", "title.mp3");
    const moralClip = await createAsset("audio", "moral.mp3");
    const clips = {
      titleAudioAssetId: titleClip.id,
      moralAudioAssetId: moralClip.id,
    };
    await prisma.storyTranslation.updateMany({
      where: { storyId: id },
      data: clips,
    });
    const readClips = async () => {
      const rows = await prisma.storyTranslation.findMany({
        where: { storyId: id },
        select: {
          language: true,
          titleAudioAssetId: true,
          moralAudioAssetId: true,
        },
      });
      return Object.fromEntries(
        rows.map(({ language, ...rest }) => [language, rest]),
      );
    };

    // The form sends every field on every save.
    await patch(id, { title: NEW_STORY.title, moral: NEW_STORY.moral });
    expect(await readClips()).toEqual({ en: clips, bn: clips });

    await patch(id, { title: { ...NEW_STORY.title, en: "Our shells" } });
    expect(await readClips()).toEqual({
      en: { ...clips, titleAudioAssetId: null },
      bn: clips,
    });

    await patch(id, { moral: { ...NEW_STORY.moral, bn: "সবাই ভাগ করো।" } });
    expect(await readClips()).toEqual({
      en: { ...clips, titleAudioAssetId: null },
      bn: { ...clips, moralAudioAssetId: null },
    });
  });

  it("edits the details and clears a picture without touching the pages", async () => {
    const picture = await createAsset("image", "shell.png");
    const created = (await post({ ...NEW_STORY, coverAssetId: picture.id }))
      .body.data;

    const res = await patch(created.id, {
      title: { en: "Our shells", bn: "আমাদের ঝিনুক" },
      gradeLevels: ["CLASS_1", "CLASS_2"],
      coverAssetId: null,
    });

    expect(res.body.data).toMatchObject({
      title: "Our shells",
      slug: "ten-shells",
      gradeLevels: ["CLASS_1", "CLASS_2"],
      moral: NEW_STORY.moral,
      coverImageUrl: null,
      pages: created.pages,
    });
  });

  it("refuses another story's page and changes nothing", async () => {
    const mine = (await post(NEW_STORY)).body.data;
    const other = (await post({ ...NEW_STORY, slug: "other" })).body.data;

    const res = await patch(mine.id, {
      theme: "Changed",
      pages: [{ id: other.pages[0].id, text: other.pages[0].text }],
    });

    expect(res.status).toBe(400);
    const after = (await request(app).get(`${BASE}/${mine.id}`)).body.data;
    expect(after.pages).toEqual(mine.pages);
    expect(after.theme).toBe("Sharing");
  });

  it("refuses to edit a published story, an empty body, a new slug and an unknown id", async () => {
    const { id } = (await post(NEW_STORY)).body.data;

    expect((await patch(id, {})).status).toBe(400);
    expect((await patch(id, { slug: "renamed" })).status).toBe(400);
    expect(
      (await patch("dddddddd-0000-4000-8000-000000000001", { theme: "x" }))
        .status,
    ).toBe(404);

    await prisma.story.update({ where: { id }, data: { status: "published" } });
    const refused = await patch(id, { theme: "Kindness" });
    expect(refused.status).toBe(409);
    expect(refused.body.error.details.code).toBe("EDIT_REQUIRES_UNPUBLISH");
  });
});
