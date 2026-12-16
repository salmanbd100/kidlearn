/**
 * Stubs `config/prisma.js` under the recorded exception in `general.md §5`. Rule 1 (stub state, not answers): the raw
 * read returns the rows the stub holds and the raw delete removes them, so dry run and `--apply` are row counts.
 * Rule 4 — what neither can prove: the SQL itself. The test database is migrated past `drop_media_kind_video`, so it
 * cannot hold a video row; the guard and the purge were checked by hand against a scratch database (spec 44 Req. 7).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  videos: [] as { id: string; url: string }[],
}));

vi.mock("../config/prisma.js", () => ({
  prisma: {
    $queryRaw: vi.fn(async () => [...store.videos]),
    $executeRaw: vi.fn(async () => {
      const count = store.videos.length;
      store.videos = [];
      return count;
    }),
  },
}));

const { cloudinaryPublicId, purgeVideoAssets } = await import(
  "./purge-video-assets.js"
);

const URL =
  "https://res.cloudinary.com/kidlearn/video/upload/v1712/kidlearn/video/letter-a.mp4";

beforeEach(() => {
  store.videos = [{ id: "asset-1", url: URL }];
});

describe("cloudinaryPublicId", () => {
  it("strips the version and extension", () => {
    expect(cloudinaryPublicId(URL)).toBe("kidlearn/video/letter-a");
  });

  it("says so for a URL that is not Cloudinary's", () => {
    expect(cloudinaryPublicId("/dev/letter-a.en.mp4")).toBeNull();
  });
});

describe("purgeVideoAssets", () => {
  it("lists and keeps every row on a dry run", async () => {
    const lines: string[] = [];

    const result = await purgeVideoAssets(false, (line) => lines.push(line));

    expect(result).toEqual({ found: 1, deleted: 0 });
    expect(store.videos).toHaveLength(1);
    expect(lines[0]).toBe(`asset-1\t${URL}\tkidlearn/video/letter-a`);
  });

  it("deletes the rows with --apply", async () => {
    const result = await purgeVideoAssets(true, () => {});

    expect(result).toEqual({ found: 1, deleted: 1 });
    expect(store.videos).toEqual([]);
  });
});
