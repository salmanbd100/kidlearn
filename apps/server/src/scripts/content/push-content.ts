import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@kidlearn/db";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { describeDatabase } from "../admin-account.js";
import { createTerminalPrompts } from "../terminal-prompts.js";
import { readContent } from "./content-snapshot.js";
import {
  assertDifferentDatabase,
  assertLocalDatabase,
  assertSameMigrations,
} from "./database.js";
import { applyPlan } from "./push-apply.js";
import { countChanges, planPush, renderPlan } from "./push-plan.js";

// A first push writes every lesson over the internet, well past Prisma's five-second default.
const TRANSACTION_LIMITS = { maxWait: 15_000, timeout: 10 * 60_000 };

export interface PushOptions {
  source: PrismaClient;
  target: PrismaClient;
  isApplied: boolean;
  /** Asked once the preview is on screen. */
  confirm: () => Promise<boolean>;
  log: (line: string) => void;
}

export async function pushContent({
  source,
  target,
  isApplied,
  confirm,
  log,
}: PushOptions): Promise<"previewed" | "nothing" | "cancelled" | "applied"> {
  await assertSameMigrations(source, target);

  const plan = planPush(await readContent(source), await readContent(target));
  const preview = renderPlan(plan);
  log(preview);

  if (countChanges(plan) === 0) return "nothing";
  if (!isApplied) {
    log(
      "Preview only: nothing was changed. Run it again with --apply to send.",
    );
    return "previewed";
  }
  if (!(await confirm())) {
    log("Cancelled. Nothing was changed.");
    return "cancelled";
  }

  await target.$transaction(async (tx) => {
    // Planned again inside the transaction: what is written must be what was read and confirmed.
    const current = planPush(await readContent(source), await readContent(tx));
    if (renderPlan(current) !== preview) {
      throw new Error(
        "Something changed since the preview, so nothing was sent. Run it again.",
      );
    }
    await applyPlan(current, tx);
  }, TRANSACTION_LIMITS);
  log("Sent.");
  return "applied";
}

function parseArguments(args: readonly string[]): { isApplied: boolean } {
  const given = args.filter((one) => one !== "--");
  const unknown = given.filter((one) => one !== "--apply");
  if (unknown.length > 0) {
    throw new Error(
      `Unknown option ${unknown.join(" ")}. Usage: pnpm content:push [--apply]`,
    );
  }
  return { isApplied: given.includes("--apply") };
}

async function main(): Promise<void> {
  const { isApplied } = parseArguments(process.argv.slice(2));
  assertLocalDatabase(env.DATABASE_URL);

  const givenUrl = process.env.CONTENT_TARGET_URL?.trim();
  if (!process.stdin.isTTY && (isApplied || !givenUrl)) {
    throw new Error(
      "content:push asks questions, so run it yourself in a terminal.",
    );
  }

  const prompts = process.stdin.isTTY ? createTerminalPrompts() : null;
  let target: PrismaClient | null = null;
  try {
    const targetUrl =
      givenUrl ||
      (
        (await prompts?.askHidden("Production database address (hidden): ")) ??
        ""
      ).trim();
    if (!URL.canParse(targetUrl)) {
      throw new Error("That is not a database address.");
    }
    assertDifferentDatabase(env.DATABASE_URL, targetUrl);

    // A second client is the point of this script: one database is read and another written.
    target = new PrismaClient({ datasourceUrl: targetUrl });
    const host = new URL(targetUrl).hostname;
    console.log(`From: ${describeDatabase(env.DATABASE_URL)}`);
    console.log(`To:   ${describeDatabase(targetUrl)}\n`);

    await pushContent({
      source: prisma,
      target,
      isApplied,
      confirm: async () =>
        (await prompts?.ask(`Type ${host} to send these changes: `))?.trim() ===
        host,
      log: (line) => console.log(line),
    });
  } finally {
    prompts?.close();
    await target?.$disconnect();
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;

if (isDirectRun) {
  try {
    await main();
  } catch (error) {
    console.error(
      "Failed:",
      error instanceof Error ? error.message : String(error),
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
