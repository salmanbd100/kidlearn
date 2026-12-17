import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { prisma } from "../config/prisma.js";

export interface VideoAssetRow {
  id: string;
  url: string;
}

/** Cloudinary's public id is the path after the version segment, without the extension. */
export function cloudinaryPublicId(url: string): string | null {
  const match = /\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i.exec(url);
  return match?.[1] ?? null;
}

export interface VideoAssetStore {
  find: () => Promise<VideoAssetRow[]>;
  deleteAll: () => Promise<number>;
}

// Raw SQL under backend.md §3's recorded exception for pre-migration scripts: the generated client no longer
// knows `video` (migration 2 dropped it from `MediaKind`), yet this runs before that migration, against rows
// the client cannot name — so it reads and deletes by the enum's text.
const databaseStore: VideoAssetStore = {
  find: () => prisma.$queryRaw<VideoAssetRow[]>`
    SELECT "id", "url" FROM "MediaAsset" WHERE "kind"::text = 'video' ORDER BY "createdAt"`,
  deleteAll: () =>
    prisma.$executeRaw`DELETE FROM "MediaAsset" WHERE "kind"::text = 'video'`,
};

/** Spec 44 Requirement 7: dry run by default; `--apply` deletes the rows, never the Cloudinary files. */
export async function purgeVideoAssets(
  isApplied: boolean,
  log: (line: string) => void = console.log,
  store: VideoAssetStore = databaseStore,
): Promise<{ found: number; deleted: number }> {
  const rows = await store.find();
  for (const row of rows) {
    log(
      `${row.id}\t${row.url}\t${cloudinaryPublicId(row.url) ?? "(not a Cloudinary URL)"}`,
    );
  }

  if (!isApplied) {
    log(
      `${rows.length} video asset(s). Dry run — nothing deleted. Re-run with --apply to delete the rows.`,
    );
    return { found: rows.length, deleted: 0 };
  }

  const deleted = rows.length === 0 ? 0 : await store.deleteAll();
  log(
    `Deleted ${deleted} row(s). Delete the listed files from Cloudinary by hand (resource type "video").`,
  );
  return { found: rows.length, deleted };
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isDirectRun) {
  try {
    await purgeVideoAssets(process.argv.includes("--apply"));
  } finally {
    await prisma.$disconnect();
  }
}
