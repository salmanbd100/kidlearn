/**
 * Every one of the 36 transition cells is asserted, not a sample: this decides
 * whether something a five-year-old can see may become visible, and the
 * `rejected → published` cell in particular must stay refused.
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
const ALLOWED_CELLS = new Set([
  "draft→in_review",
  "draft→archived",
  "in_review→approved",
  "in_review→rejected",
  "in_review→draft",
  "approved→published",
  "approved→draft",
  "rejected→draft",
  "rejected→archived",
  "published→draft",
  "published→archived",
  "archived→draft",
]);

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
    // The diagonal is empty: a no-op transition would re-stamp `updatedBy`/`updatedAt` and look like a review nobody performed.
    for (const status of CONTENT_STATUS_VALUES) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it("keeps rejected content at least three hops from published", () => {
    // Re-review rule (FR-CMS-06): rejected work must be reworked and reviewed again, not un-rejected into published.
    expect(canTransition("rejected", "published")).toBe(false);
    expect(canTransition("rejected", "approved")).toBe(false);
    expect(canTransition("rejected", "in_review")).toBe(false);

    const path = [
      "rejected",
      "draft",
      "in_review",
      "approved",
      "published",
    ] as const;
    for (let i = 0; i < path.length - 1; i += 1) {
      expect(canTransition(path[i], path[i + 1])).toBe(true);
    }
  });

  it("lets nothing but approved content be published", () => {
    for (const from of CONTENT_STATUS_VALUES) {
      expect(canTransition(from, "published")).toBe(from === "approved");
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
    expect(() => assertTransition("approved", "published")).not.toThrow();
  });

  it("throws a 409 CONFLICT naming both ends of the illegal hop", () => {
    try {
      assertTransition("rejected", "published");
      expect.unreachable("assertTransition should have thrown");
    } catch (error) {
      // Narrowed by the assertions below, not a cast: a wrong error type must fail the test.
      expect(error).toMatchObject({
        statusCode: 409,
        code: "CONFLICT",
        details: {
          code: "INVALID_TRANSITION",
          from: "rejected",
          to: "published",
          allowed: ALLOWED_TRANSITIONS.rejected,
        },
      });
    }
  });

  it("throws on a self-transition", () => {
    expect(() => assertTransition("published", "published")).toThrow();
  });
});

describe("assertEditable", () => {
  it.each(["draft", "rejected", "archived"] as const)(
    "allows an edit at %s",
    (status) => {
      expect(() => assertEditable(status)).not.toThrow();
    },
  );

  // An edit does not move the status, so `approved → published` would otherwise ship words the reviewer never saw.
  it.each(["in_review", "approved"] as const)(
    "refuses an edit at %s, where a review decision rides on the content",
    (status) => {
      expect(() => assertEditable(status)).toThrow(
        expect.objectContaining({
          statusCode: 409,
          details: expect.objectContaining({
            code: "EDIT_REQUIRES_UNPUBLISH",
            status,
          }),
        }),
      );
    },
  );

  it("refuses an edit to a published row with a 409 that names the way out", () => {
    // The matrix never sees an edit, so a `PATCH` on a live lesson would reach a child without re-review.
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
    expect(nextStatuses("in_review")).toEqual([
      "approved",
      "rejected",
      "draft",
    ]);
  });

  it("hands back a copy, so a caller cannot widen the matrix", () => {
    // A client-side `.push()` reaching the shared constant would add a transition the server refuses, for every later request.
    const returned = nextStatuses("draft");
    returned.push("published");

    expect(ALLOWED_TRANSITIONS.draft).toEqual(["in_review", "archived"]);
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
