/**
 * Every transition cell is asserted, not a sample: this decides whether
 * something a child can see may become visible.
 *
 * The matrix is pure data. The library lookup reads Prisma, stubbed under the
 * general.md §5 exception; `content.service.db.test.ts` proves it on Postgres.
 */
import { describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  questions: [] as { quizId: string; definition: unknown }[],
  mediaAssets: [] as { url: string }[],
}));

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    quizQuestion: {
      findMany: async ({ where }: { where: { quizId: string } }) =>
        store.questions.filter((one) => one.quizId === where.quizId),
    },
    mediaAsset: {
      findMany: async ({ where }: { where: { url: { in: string[] } } }) =>
        store.mediaAssets.filter((asset) => where.url.in.includes(asset.url)),
    },
  },
}));

const {
  ALLOWED_TRANSITIONS,
  assertEditable,
  assertTransition,
  CONTENT_STATUS_VALUES,
  canTransition,
  nextStatuses,
  collectAssetUrls,
  readQuizUnregisteredUrls,
} = await import("./content-status.service.js");

// The matrix written out by hand rather than read back from `ALLOWED_TRANSITIONS`.
const ALLOWED_CELLS = new Set(["draft→published", "published→draft"]);

describe("canTransition", () => {
  it.each(
    CONTENT_STATUS_VALUES.flatMap((from) =>
      CONTENT_STATUS_VALUES.map((to) => ({
        from,
        to,
        isAllowed: ALLOWED_CELLS.has(`${from}→${to}`),
      })),
    ),
  )("$from → $to is allowed: $isAllowed", ({ from, to, isAllowed }) => {
    expect(canTransition(from, to)).toBe(isAllowed);
  });

  it("refuses every self-transition", () => {
    // The diagonal is empty: a no-op transition would re-stamp `updatedBy`/`updatedAt` and look like a change nobody made.
    for (const status of CONTENT_STATUS_VALUES) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it("reaches every status from somewhere, so nothing is a dead end", () => {
    for (const status of CONTENT_STATUS_VALUES) {
      const reachable = CONTENT_STATUS_VALUES.some((from) =>
        canTransition(from, status),
      );
      const escapable = ALLOWED_TRANSITIONS[status].length > 0;
      expect(
        { status, reachable, escapable },
        `${status} must be both reachable and escapable`,
      ).toEqual({ status, reachable: true, escapable: true });
    }
  });
});

describe("assertTransition", () => {
  it("returns quietly on a legal hop", () => {
    expect(() => assertTransition("draft", "published")).not.toThrow();
  });

  it("throws a 409 CONFLICT naming both ends of the illegal hop", () => {
    try {
      assertTransition("published", "published");
      expect.unreachable("assertTransition should have thrown");
    } catch (error) {
      // Narrowed by the assertions below, not a cast: a wrong error type must fail the test.
      expect(error).toMatchObject({
        statusCode: 409,
        code: "CONFLICT",
        details: {
          code: "INVALID_TRANSITION",
          from: "published",
          to: "published",
          allowed: ALLOWED_TRANSITIONS.published,
        },
      });
    }
  });
});

describe("assertEditable", () => {
  it("allows an edit of a draft", () => {
    expect(() => assertEditable("draft")).not.toThrow();
  });

  it("refuses an edit to a published row with a 409 that names the way out", () => {
    // The matrix never sees an edit, so a `PATCH` on a live lesson would reach a child half finished.
    try {
      assertEditable("published");
      expect.unreachable("assertEditable should have thrown");
    } catch (error) {
      expect(error).toMatchObject({
        statusCode: 409,
        code: "CONFLICT",
        details: {
          code: "EDIT_REQUIRES_UNPUBLISH",
          status: "published",
          allowed: ALLOWED_TRANSITIONS.published,
        },
      });
    }
  });

  it("offers draft as a way out, so the refusal is actionable", () => {
    // `allowed` becomes the CMS's Withdraw button: if `published` lost its hop to `draft`, a published row would be uneditable with no way back.
    expect(ALLOWED_TRANSITIONS.published).toContain("draft");
  });
});

describe("nextStatuses", () => {
  it("returns the legal next states for a status", () => {
    expect(nextStatuses("published")).toEqual(["draft"]);
  });

  it("hands back a copy, so a caller cannot widen the matrix", () => {
    // A client-side `.push()` reaching the shared constant would add a transition the server refuses, for every later request.
    const returned = nextStatuses("draft");
    returned.push("draft");

    expect(ALLOWED_TRANSITIONS.draft).toEqual(["published"]);
  });
});

describe("readQuizUnregisteredUrls", () => {
  it("names every link the library does not hold", async () => {
    const library = "https://res.cloudinary.com/test-cloud/image/upload/a.png";
    store.mediaAssets = [{ url: library }];
    store.questions = [
      {
        quizId: "quiz-1",
        definition: {
          options: [
            { image: { kind: "image", url: library } },
            {
              image: {
                kind: "image",
                url: "https://tracker.example.com/p.png",
              },
            },
          ],
        },
      },
    ];

    expect(await readQuizUnregisteredUrls("quiz-1")).toEqual([
      "https://tracker.example.com/p.png",
    ]);
  });
});

describe("collectAssetUrls", () => {
  it("finds a url at any depth, once each", () => {
    const urls = collectAssetUrls({
      promptAudio: {
        en: { url: "https://a/en.mp3" },
        bn: { url: "https://a/bn.mp3" },
      },
      options: [
        { image: { url: "https://a/x.png" } },
        { image: { url: "https://a/x.png" } },
      ],
      text: { en: "url", bn: "url" },
    });

    expect([...urls].sort()).toEqual([
      "https://a/bn.mp3",
      "https://a/en.mp3",
      "https://a/x.png",
    ]);
  });
});
