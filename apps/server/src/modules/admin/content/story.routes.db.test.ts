import {
  AdminStoryListResponseSchema,
  AdminStoryResponseSchema,
} from "@kidlearn/types";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../../app.js";
import { auth } from "../../../config/auth.js";
import { prisma } from "../../../config/prisma.js";
import { assertContract } from "../../../openapi/assert-contract.js";
import {
  createCurriculum,
  createSignedInAdmin,
} from "../../../shared/testing/factories.js";

const BASE = "/api/admin/content/stories";

async function createStory(slug: string, status: "draft" | "archived") {
  const { world } = await createCurriculum();
  return prisma.story.create({
    data: {
      slug,
      title: `Title of ${slug}`,
      theme: "Sharing",
      worldId: world.id,
      gradeLevels: ["CLASS_1"],
      status,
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
  vi.spyOn(auth.api, "getSession").mockResolvedValue({
    user: { id: admin.authUserId, email: admin.email, name: admin.name },
    session: {
      id: "session",
      userId: admin.authUserId,
      createdAt: new Date(),
    },
  } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the admin story endpoints", () => {
  it("lists stories, hiding archived ones unless asked", async () => {
    await createStory("kind-crow", "draft");
    await createStory("old-crow", "archived");

    const visible = await request(app).get(BASE);
    const all = await request(app).get(`${BASE}?includeArchived=true`);

    assertContract(
      AdminStoryListResponseSchema,
      visible.body,
      "GET /api/admin/content/stories",
    );
    expect(visible.body.data).toMatchObject([
      { slug: "kind-crow", pageCount: 2, status: "draft" },
    ]);
    expect(all.body.data).toHaveLength(2);
  });

  it("reads the pages in reading order, with an empty string for a missing translation", async () => {
    const story = await createStory("kind-crow", "draft");

    const res = await request(app).get(`${BASE}/${story.id}`);

    assertContract(
      AdminStoryResponseSchema,
      res.body,
      "GET /api/admin/content/stories/{id}",
    );
    expect(res.body.data.pages).toEqual([
      {
        pageNumber: 1,
        illustrationUrl: null,
        text: { en: "One.", bn: "এক।" },
      },
      { pageNumber: 2, illustrationUrl: null, text: { en: "Two.", bn: "" } },
    ]);
    expect(res.body.data.moral).toEqual({ en: "Share.", bn: "" });
  });

  it("publishes through review and approval, and refuses the shortcut", async () => {
    const story = await createStory("kind-crow", "draft");
    const move = (to: string) =>
      request(app).post(`${BASE}/${story.id}/transition`).send({ to });

    const shortcut = await move("published");
    expect(shortcut.status).toBe(409);
    expect(shortcut.body.error.details.code).toBe("INVALID_TRANSITION");

    await move("in_review");
    await move("approved");
    const published = await move("published");

    expect(published.status).toBe(200);
    assertContract(
      AdminStoryResponseSchema,
      published.body,
      "POST /api/admin/content/stories/{id}/transition",
    );
    expect(published.body.data.status).toBe("published");
  });

  it("answers 404 for a story that does not exist", async () => {
    const id = "dddddddd-0000-4000-8000-000000000001";

    expect((await request(app).get(`${BASE}/${id}`)).status).toBe(404);
    expect(
      (
        await request(app)
          .post(`${BASE}/${id}/transition`)
          .send({ to: "in_review" })
      ).status,
    ).toBe(404);
  });
});
