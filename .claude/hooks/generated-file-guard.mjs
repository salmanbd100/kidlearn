#!/usr/bin/env node
// PreToolUse guard: refuses hand edits to files another tool owns — the pnpm lockfile, migrations
// that have reached `dev`, and the `@generated` regions of tokens.css. Exit 2 blocks the edit and
// shows Claude the reason; any other failure lets the edit through.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

const MIGRATIONS = "packages/db/prisma/migrations/";
const TOKENS = "packages/ui/src/styles/tokens.css";

function git(cwd, ...args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function block(reason) {
  console.error(`Blocked: ${reason}`);
  process.exit(2);
}

function isOnDev(root, path) {
  // A clone may have no local `dev`, and a local one may be behind.
  return ["origin/dev", "dev"].some(
    (ref) => git(root, "cat-file", "-e", `${ref}:${path}`) !== null,
  );
}

function generatedRegions(css) {
  const regions = /\/\* @generated:(\w+) \*\/[\s\S]*?\/\* @end:\1 \*\//g;
  return new Map([...css.matchAll(regions)].map((m) => [m[1], m[0]]));
}

function contentAfter(input, before) {
  if (typeof input.content === "string") return input.content;
  const { old_string: from, new_string: to, replace_all: isAll } = input;
  // A replacer function, because `$` in a replacement string is special.
  return isAll
    ? before.replaceAll(from, () => to)
    : before.replace(from, () => to);
}

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));

let directory;
try {
  directory = realpathSync(dirname(input.file_path));
} catch {
  // A new file in a new folder cannot be one of the files guarded here.
  process.exit(0);
}
const root = git(directory, "rev-parse", "--show-toplevel");
if (!root) process.exit(0);

const file = join(directory, basename(input.file_path));
const path = relative(root, file).split(sep).join("/");

if (path === "pnpm-lock.yaml") {
  block(
    "pnpm-lock.yaml is written by pnpm. Change package.json and run `pnpm install`.",
  );
}

if (path.startsWith(MIGRATIONS) && isOnDev(root, path)) {
  block(
    `${path} is already on \`dev\`, so databases may have applied it. Add a new migration instead.`,
  );
}

if (path === TOKENS) {
  const before = readFileSync(file, "utf8");
  const after = generatedRegions(contentAfter(input, before));
  for (const [name, region] of generatedRegions(before)) {
    if (after.get(name) !== region) {
      block(
        `this changes the \`@generated:${name}\` region of tokens.css. Edit packages/tokens/src/index.ts, then run \`pnpm --filter @kidlearn/ui tokens:generate\`.`,
      );
    }
  }
}
