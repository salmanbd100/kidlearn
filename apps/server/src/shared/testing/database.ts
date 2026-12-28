import type { PrismaClient } from "@kidlearn/db";
import { prisma } from "../../config/prisma.js";

// Raw SQL, banned by `backend.md §3` elsewhere: truncation has no query-API equivalent and this is test-only.

let tables: string | undefined;

/** One `TRUNCATE … CASCADE` so a new model can never be forgotten. */
export async function resetDatabase(
  client: PrismaClient = prisma,
): Promise<void> {
  if (tables === undefined) {
    const rows = await client.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    tables = rows.map(({ tablename }) => `"public"."${tablename}"`).join(", ");
  }
  await client.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`,
  );
}
