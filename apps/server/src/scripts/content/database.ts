import type { PrismaClient } from "@kidlearn/db";
import { isLocalUrl } from "../../config/env.js";

/** Never prints the address: it carries the password. */
export function assertLocalDatabase(databaseUrl: string): void {
  if (isLocalUrl(databaseUrl)) return;
  throw new Error(
    `DATABASE_URL points at ${new URL(databaseUrl).hostname}, not this computer. Content is written and tested locally, then sent with content:push.`,
  );
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function identify(databaseUrl: string): string {
  const { hostname, port, pathname } = new URL(databaseUrl);
  const host = LOOPBACK_HOSTS.has(hostname) ? "localhost" : hostname;
  return `${host}:${port || "5432"}${pathname}`;
}

export function assertDifferentDatabase(source: string, target: string): void {
  if (identify(source) !== identify(target)) return;
  throw new Error(
    "The target is the local database itself. Give the production address.",
  );
}

/** Raw SQL: Prisma's own bookkeeping table is not in the schema, so the client cannot name it. */
export async function readMigrations(
  db: Pick<PrismaClient, "$queryRaw">,
): Promise<string[]> {
  const rows = await db.$queryRaw<{ migration_name: string }[]>`
    SELECT migration_name FROM _prisma_migrations
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
    ORDER BY migration_name`;
  return rows.map((row) => row.migration_name);
}

export async function assertSameMigrations(
  source: Pick<PrismaClient, "$queryRaw">,
  target: Pick<PrismaClient, "$queryRaw">,
): Promise<void> {
  const [here, there] = await Promise.all([
    readMigrations(source),
    readMigrations(target),
  ]);
  const missingThere = here.filter((name) => !there.includes(name));
  const missingHere = there.filter((name) => !here.includes(name));
  if (missingThere.length === 0 && missingHere.length === 0) return;

  throw new Error(
    [
      "The two databases have different migrations, so content cannot be copied safely.",
      ...missingThere.map((name) => `  missing in production: ${name}`),
      ...missingHere.map((name) => `  missing here: ${name}`),
    ].join("\n"),
  );
}
