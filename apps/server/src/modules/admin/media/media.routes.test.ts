/**
 * Stubs `config/prisma.js` under the recorded exception in `general.md §5`; the four bounds:
 *  1. Stub state: one `mediaAsset` array; the stub applies the route's real `where` and `orderBy`.
 *  2. The `?language=bn` case asserts a language-neutral image is excluded, a claim about the `where`.
 *  3. Not applicable: a `MediaAsset` has no status; the entities pointing at it carry it.
 *  4. Cloudinary accepting the signature is asserted against the documented algorithm (signing test);
 *     that the browser bypasses this server is covered in `apps/web/lib/admin-api.ts`.
 */

import { createHash } from "node:crypto";
import {
  MediaAssetListResponseSchema,
  MediaAssetResponseSchema,
  UploadSignatureResponseSchema,
} from "@kidlearn/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertContract } from "../../../openapi/assert-contract.js";
import request from "../../../shared/testing/request.js";

const BASE = "/api/admin/media";

const ADMIN_USER_ID = "user_admin_1";
const PARENT_USER_ID = "user_parent_1";

/** Must match `vitest.setup.ts`. */
const CLOUD_NAME = "test-cloud";
const API_KEY = "test-api-key";
const API_SECRET = "test-api-secret";

const DELIVERY_BASE = `https://res.cloudinary.com/${CLOUD_NAME}`;

const FIXED_NOW_MS = 1_767_225_600_000;
const FIXED_TIMESTAMP = Math.round(FIXED_NOW_MS / 1000);

type Row = Record<string, unknown> & { id: string };

const store = vi.hoisted(() => ({
  admins: [] as Array<Record<string, unknown> & { authUserId: string | null }>,
  assets: [] as Row[],
}));

const db = vi.hoisted(() => ({ adminFindUnique: vi.fn() }));

vi.mock("../../../config/prisma.js", () => {
  const matches = (row: Row, where: Record<string, unknown> = {}): boolean =>
    Object.entries(where).every(([column, value]) => row[column] === value);

  const client = {
    adminUser: { findUnique: db.adminFindUnique },
    mediaAsset: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row: Row = {
          id: `00000000-0000-4000-8000-${String(store.assets.length + 1).padStart(12, "0")}`,
          createdAt: new Date(
            `2026-08-2${store.assets.length + 1}T00:00:00.000Z`,
          ),
          language: null,
          ...data,
        };
        store.assets.push(row);
        return row;
      },
      // Newest first with `id` tie-break, then Prisma cursor semantics: start at the cursor row, `skip` it, `take` the page.
      findMany: async ({
        where,
        take,
        cursor,
        skip = 0,
      }: {
        where?: Record<string, unknown>;
        take?: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const sorted = store.assets
          .filter((row) => matches(row, where))
          .sort(
            (left, right) =>
              (right.createdAt as Date).getTime() -
                (left.createdAt as Date).getTime() ||
              String(right.id).localeCompare(String(left.id)),
          );
        const start = cursor
          ? sorted.findIndex((row) => row.id === cursor.id)
          : 0;
        if (start === -1) return [];
        return sorted.slice(
          start + skip,
          take ? start + skip + take : undefined,
        );
      },
    },
    // Present so a stray parent-provisioning read fails loudly: no admin route may create a Parent row.
    parent: { findUnique: vi.fn(), upsert: vi.fn() },
    account: { findFirst: vi.fn() },
  };

  return { prisma: client };
});

const { app } = await import("../../../app.js");
const { adminAuth } = await import("../../../config/auth.js");

function mockSession(userId: string) {
  // Only the fields the guards read, narrowing the deep better-auth return type.
  vi.spyOn(adminAuth.api, "getSession").mockResolvedValue({
    user: { id: userId, email: "someone@example.com", name: "Someone" },
    session: { id: `session_${userId}`, userId, createdAt: new Date() },
  } as unknown as Awaited<ReturnType<typeof adminAuth.api.getSession>>);
}

beforeEach(() => {
  store.admins = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      email: "reviewer@kidlearn.test",
      name: "Reviewer One",
      role: "admin",
      authUserId: ADMIN_USER_ID,
    },
  ];
  store.assets = [];
  db.adminFindUnique.mockReset();
  db.adminFindUnique.mockImplementation(
    async ({ where }: { where: { authUserId?: string } }) =>
      store.admins.find((row) => row.authUserId === where.authUserId) ?? null,
  );
  mockSession(ADMIN_USER_ID);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the admin guard covers every media path", () => {
  const PROBES = [
    { method: "post" as const, path: `${BASE}/sign` },
    { method: "post" as const, path: BASE },
    { method: "get" as const, path: BASE },
  ];

  it.each(PROBES)(
    "401 unauthenticated: $method $path",
    async ({ method, path }) => {
      vi.spyOn(adminAuth.api, "getSession").mockResolvedValue(null);

      const res = await request(app)[method](path).send({});

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHORIZED");
      expect(store.assets).toEqual([]);
    },
  );

  it.each(PROBES)(
    "403 for a signed-in parent: $method $path",
    async ({ method, path }) => {
      // A Google sign-in never writes an AdminUser row; that absence is the authorisation check.
      mockSession(PARENT_USER_ID);

      const res = await request(app)[method](path).send({});

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
      expect(store.assets).toEqual([]);
    },
  );
});

describe("POST /api/admin/media/sign", () => {
  const OPERATION = "POST /api/admin/media/sign";

  it("signs the timestamp, folder and formats with Cloudinary's documented algorithm", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(FIXED_NOW_MS);

    const res = await request(app).post(`${BASE}/sign`).send({ kind: "image" });

    expect(res.status).toBe(200);
    assertContract(UploadSignatureResponseSchema, res.body, OPERATION);

    // Recomputed independently (sorted `key=value`, `&`-joined, secret appended, SHA-1): evidence Cloudinary accepts it.
    const expected = createHash("sha1")
      .update(
        `allowed_formats=png,jpg,jpeg,webp,gif&folder=kidlearn/image&timestamp=${FIXED_TIMESTAMP}${API_SECRET}`,
      )
      .digest("hex");

    expect(res.body.data).toEqual({
      timestamp: FIXED_TIMESTAMP,
      folder: "kidlearn/image",
      allowedFormats: "png,jpg,jpeg,webp,gif",
      signature: expected,
      apiKey: API_KEY,
      cloudName: CLOUD_NAME,
    });
  });

  it("folders each kind separately", async () => {
    const res = await request(app).post(`${BASE}/sign`).send({ kind: "audio" });

    expect(res.body.data.folder).toBe("kidlearn/audio");
  });

  it("never lets an image credential upload SVG, which can carry script", async () => {
    const res = await request(app).post(`${BASE}/sign`).send({ kind: "image" });

    expect(res.body.data.allowedFormats.split(",")).not.toContain("svg");
  });

  it("never returns the API secret", async () => {
    const res = await request(app).post(`${BASE}/sign`).send({ kind: "audio" });

    expect(res.text).not.toContain(API_SECRET);
  });

  it("refuses to sign a video upload: lessons have no video (spec 44)", async () => {
    const res = await request(app).post(`${BASE}/sign`).send({ kind: "video" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });

  it("rejects a kind that is not one of the two", async () => {
    const res = await request(app).post(`${BASE}/sign`).send({ kind: "pdf" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });
});

describe("POST /api/admin/media", () => {
  const OPERATION = "POST /api/admin/media";

  it("registers a delivery URL for this cloud", async () => {
    // Audio is delivered under Cloudinary's `video` resource type, so the path says video.
    const res = await request(app)
      .post(BASE)
      .send({
        url: `${DELIVERY_BASE}/video/upload/v1/kidlearn/audio/letter-a.mp3`,
        kind: "audio",
        language: "en",
      });

    expect(res.status).toBe(201);
    assertContract(MediaAssetResponseSchema, res.body, OPERATION);
    expect(res.body.data).toMatchObject({ kind: "audio", language: "en" });
    expect(store.assets).toHaveLength(1);
  });

  it("stores an omitted language as an explicit null", async () => {
    const res = await request(app)
      .post(BASE)
      .send({
        url: `${DELIVERY_BASE}/image/upload/v1/kidlearn/image/apple.png`,
        kind: "image",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.language).toBeNull();
  });

  it("rejects a URL on another host", async () => {
    // The upload never touched this server, so without this check the endpoint would store any URL a child's lesson later plays.
    const res = await request(app).post(BASE).send({
      url: "https://evil.example.com/video/upload/v1/nasty.mp3",
      kind: "audio",
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
    expect(store.assets).toEqual([]);
  });

  it("rejects a delivery URL for a different Cloudinary cloud", async () => {
    const res = await request(app).post(BASE).send({
      url: "https://res.cloudinary.com/someone-else/image/upload/v1/x.png",
      kind: "image",
    });

    expect(res.status).toBe(400);
    expect(store.assets).toEqual([]);
  });

  it("rejects a prefix that only looks like ours", async () => {
    // `startsWith` on the cloud name alone would accept `test-cloud-evil`.
    const res = await request(app)
      .post(BASE)
      .send({
        url: `https://res.cloudinary.com/${CLOUD_NAME}-evil/image/upload/v1/x.png`,
        kind: "image",
      });

    expect(res.status).toBe(400);
    expect(store.assets).toEqual([]);
  });

  it.each([
    "../someone-else",
    "%2e%2e/someone-else",
    "%2E%2E/someone-else",
    "./../someone-else",
  ])("rejects a path that climbs out of our cloud (%s)", async (climb) => {
    // The prefix test passes on the raw string, but the browser resolves dot segments onto another cloud.
    const res = await request(app)
      .post(BASE)
      .send({
        url: `${DELIVERY_BASE}/${climb}/image/upload/v1/x.png`,
        kind: "image",
      });

    expect(res.status).toBe(400);
    expect(store.assets).toEqual([]);
  });

  it("rejects an unknown field rather than dropping it", async () => {
    const res = await request(app)
      .post(BASE)
      .send({
        url: `${DELIVERY_BASE}/image/upload/v1/x.png`,
        kind: "image",
        publicId: "x",
      });

    expect(res.status).toBe(400);
  });
});

describe("GET /api/admin/media", () => {
  const OPERATION = "GET /api/admin/media";

  async function seedThree() {
    await request(app)
      .post(BASE)
      .send({ url: `${DELIVERY_BASE}/a.png`, kind: "image" });
    await request(app)
      .post(BASE)
      .send({ url: `${DELIVERY_BASE}/b.mp3`, kind: "audio", language: "en" });
    await request(app)
      .post(BASE)
      .send({ url: `${DELIVERY_BASE}/c.mp3`, kind: "audio", language: "bn" });
  }

  it("lists every asset newest first", async () => {
    await seedThree();

    const res = await request(app).get(BASE);

    expect(res.status).toBe(200);
    assertContract(MediaAssetListResponseSchema, res.body, OPERATION);
    expect(res.body.data.map((asset: { url: string }) => asset.url)).toEqual([
      `${DELIVERY_BASE}/c.mp3`,
      `${DELIVERY_BASE}/b.mp3`,
      `${DELIVERY_BASE}/a.png`,
    ]);
  });

  it("filters by kind", async () => {
    await seedThree();

    const res = await request(app).get(`${BASE}?kind=audio`);

    expect(res.body.data).toHaveLength(2);
  });

  it("excludes language-neutral assets when a language is asked for", async () => {
    await seedThree();

    const res = await request(app).get(`${BASE}?kind=audio&language=bn`);

    expect(res.body.data.map((asset: { url: string }) => asset.url)).toEqual([
      `${DELIVERY_BASE}/c.mp3`,
    ]);
  });

  it("pages by cursor, newest first, without repeating an asset", async () => {
    await seedThree();

    const first = await request(app).get(`${BASE}?limit=2`);
    const lastId = first.body.data[1].id;
    const second = await request(app).get(`${BASE}?limit=2&before=${lastId}`);

    assertContract(MediaAssetListResponseSchema, second.body, OPERATION);
    expect(first.body.data.map((asset: { url: string }) => asset.url)).toEqual([
      `${DELIVERY_BASE}/c.mp3`,
      `${DELIVERY_BASE}/b.mp3`,
    ]);
    expect(second.body.data.map((asset: { url: string }) => asset.url)).toEqual(
      [`${DELIVERY_BASE}/a.png`],
    );
  });

  it("caps a page at 200", async () => {
    const res = await request(app).get(`${BASE}?limit=201`);

    expect(res.status).toBe(400);
  });

  it("rejects an unknown filter", async () => {
    const res = await request(app).get(`${BASE}?kind=audio&mood=cheerful`);

    expect(res.status).toBe(400);
  });
});
