/**
 * No Prisma stub (`general.md §5`): the purge logic takes its store as an argument, and the test passes an
 * in-memory one. The SQL itself cannot run here — the test database is migrated past `drop_media_kind_video`,
 * so it holds no video row — and was checked by hand against a scratch database (runbook.md, spec 44 entry).
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  cloudinaryPublicId,
  purgeVideoAssets,
  type VideoAssetRow,
  type VideoAssetStore,
} from "./purge-video-assets.js";

let rows: VideoAssetRow[];
const store: VideoAssetStore = {
  find: async () => [...rows],
  deleteAll: async () => {
    const count = rows.length;
    rows = [];
    return count;
  },
};

const URL =
  "https://res.cloudinary.com/kidlearn/video/upload/v1712/kidlearn/video/letter-a.mp4";

beforeEach(() => {
  rows = [{ id: "asset-1", url: URL }];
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

    const result = await purgeVideoAssets(
      false,
      (line) => lines.push(line),
      store,
    );

    expect(result).toEqual({ found: 1, deleted: 0 });
    expect(rows).toHaveLength(1);
    expect(lines[0]).toBe(`asset-1\t${URL}\tkidlearn/video/letter-a`);
  });

  it("deletes the rows with --apply", async () => {
    const result = await purgeVideoAssets(true, () => {}, store);

    expect(result).toEqual({ found: 1, deleted: 1 });
    expect(rows).toEqual([]);
  });
});
