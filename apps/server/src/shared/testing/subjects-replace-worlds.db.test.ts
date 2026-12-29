import { readFileSync } from "node:fs";
import type { Prisma } from "@kidlearn/db";
import { describe, expect, it } from "vitest";
import { prisma } from "../../config/prisma.js";

const migration = readFileSync(
  new URL(
    "../../../../../packages/db/prisma/migrations/20261229020000_subjects_replace_worlds/migration.sql",
    import.meta.url,
  ),
  "utf8",
);
const guard = /^DO \$\$[\s\S]*?^END \$\$;$/m.exec(migration)?.[0] ?? "";

class RolledBack extends Error {}

/** Temporary tables hide the real ones for this transaction only, so the old shape can exist again. */
async function runGuard(rows: {
  world: string;
  lesson: string;
  story: string;
}) {
  const run = async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw`CREATE TEMP TABLE "World" ("id" TEXT, "status" TEXT) ON COMMIT DROP`;
    await tx.$executeRaw`CREATE TEMP TABLE "Lesson" ("worldId" TEXT, "status" TEXT) ON COMMIT DROP`;
    await tx.$executeRaw`CREATE TEMP TABLE "Story" ("worldId" TEXT, "status" TEXT) ON COMMIT DROP`;
    await tx.$executeRaw`INSERT INTO "World" VALUES ('w', ${rows.world})`;
    await tx.$executeRaw`INSERT INTO "Lesson" VALUES ('w', ${rows.lesson})`;
    await tx.$executeRaw`INSERT INTO "Story" VALUES ('w', ${rows.story})`;
    await tx.$executeRawUnsafe(guard);
    throw new RolledBack();
  };
  return prisma.$transaction(run);
}

describe("the migration that drops worlds", () => {
  it.each([
    ["lesson", { world: "draft", lesson: "published", story: "draft" }],
    ["story", { world: "in_review", lesson: "draft", story: "published" }],
  ])(
    "stops when a published %s is hidden only by its world",
    async (_, rows) => {
      await expect(runGuard(rows)).rejects.toThrow(
        /hidden only by their world/,
      );
    },
  );

  it.each([
    [
      "everything is published",
      { world: "published", lesson: "published", story: "published" },
    ],
    [
      "nothing in a draft world is published",
      { world: "draft", lesson: "draft", story: "approved" },
    ],
  ])("goes ahead when %s", async (_, rows) => {
    await expect(runGuard(rows)).rejects.toThrow(RolledBack);
  });
});
