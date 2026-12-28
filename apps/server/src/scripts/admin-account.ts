import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { ADMIN_MIN_PASSWORD_LENGTH } from "../config/auth.js";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { type SeedAdminResult, seedAdmin } from "./seed-admin.js";
import {
  createTerminalPrompts,
  type TerminalPrompts,
} from "./terminal-prompts.js";

/** Names the target without the password. The username stays: on Supabase it carries the project ref. */
export function describeDatabase(databaseUrl: string): string {
  const { username, host, pathname } = new URL(databaseUrl);
  return `${username}@${host}${pathname}`;
}

async function askUntilValid(
  ask: () => Promise<string>,
  findProblem: (value: string) => string | null,
  log: (line: string) => void,
): Promise<string> {
  for (;;) {
    const value = await ask();
    const problem = findProblem(value);
    if (problem === null) return value;
    log(problem);
  }
}

/** Creates the admin, or resets the password when the email already has one. Null when the operator backs out. */
export async function runAdminAccount(
  { ask, askHidden, log }: TerminalPrompts,
  databaseUrl: string,
): Promise<SeedAdminResult | null> {
  log(`Database: ${describeDatabase(databaseUrl)}`);

  const email = await askUntilValid(
    async () => (await ask("Admin email: ")).trim().toLowerCase(),
    (value) =>
      z.string().email().safeParse(value).success
        ? null
        : "That is not a valid email address.",
    log,
  );

  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    log(
      `${email} is already an admin. This resets the password and signs them out everywhere.`,
    );
  } else {
    log(`${email} is not an admin yet. This creates the account.`);
  }

  const name =
    existing?.name ??
    (await askUntilValid(
      async () => (await ask("Admin name: ")).trim(),
      (value) => (value === "" ? "The name cannot be empty." : null),
      log,
    ));

  const password = await askUntilValid(
    () =>
      askHidden(
        `${existing ? "New password" : "Password"} (at least ${ADMIN_MIN_PASSWORD_LENGTH} characters, hidden): `,
      ),
    (value) =>
      value.length < ADMIN_MIN_PASSWORD_LENGTH
        ? `The password must be at least ${ADMIN_MIN_PASSWORD_LENGTH} characters.`
        : null,
    log,
  );
  if ((await askHidden("Repeat the password: ")) !== password) {
    log("The passwords do not match. Nothing was changed.");
    return null;
  }

  const answer = await ask(
    existing ? "Reset the password? (y/N) " : "Create this admin? (y/N) ",
  );
  if (!/^y(es)?$/i.test(answer.trim())) {
    log("Cancelled. Nothing was changed.");
    return null;
  }

  const result = await seedAdmin({ email, password, name });
  log(
    result.isCreated
      ? `Created admin ${result.admin.email}.`
      : `Updated the password for ${result.admin.email}.`,
  );
  return result;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isDirectRun) {
  if (process.stdin.isTTY) {
    const prompts = createTerminalPrompts();
    try {
      await runAdminAccount(prompts, env.DATABASE_URL);
    } catch (error) {
      console.error(
        "Failed:",
        error instanceof Error ? error.message : String(error),
      );
      process.exitCode = 1;
    } finally {
      prompts.close();
      await prisma.$disconnect();
    }
  } else {
    console.error(
      "admin:account asks questions, so it needs a terminal. Use seed:admin for unattended runs.",
    );
    process.exitCode = 1;
  }
}
