#!/usr/bin/env node
// PreToolUse guard: refuses a `git push` that reaches `dev` (a production release) or `main`, and any
// forced push. The repository ruleset does not stop these, because the owner's account bypasses it.
// It catches accidents, not evasion: a push inside `bash -c` or a script is not seen. Exit 2 blocks
// the command and shows Claude the reason; any other failure lets it through.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const PROTECTED = new Set(["dev", "main"]);
const GIT_OPTIONS_WITH_VALUE = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
]);
const PUSH_OPTIONS_WITH_VALUE = new Set([
  "-o",
  "--push-option",
  "--repo",
  "--receive-pack",
  "--exec",
]);

function block(reason) {
  console.error(`Blocked: ${reason}`);
  process.exit(2);
}

// Quoted text stays one word, so a commit message that mentions a push is not mistaken for one.
function splitCommands(script) {
  const text = script
    .replace(/\\\n/g, " ")
    .replace(/<<-?\s*(["']?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|$)/g, "$3");
  const commands = [[]];
  const tokens =
    /((?:"(?:\\.|[^"\\])*"|'[^']*'|\\.|[^\s;&|()"'\\])+)|([;&|()\n])/g;
  for (const [, word, separator] of text.matchAll(tokens)) {
    if (separator) commands.push([]);
    else commands.at(-1).push(word.replace(/["']/g, ""));
  }
  return commands;
}

function currentBranch(cwd) {
  try {
    return execFileSync("git", ["branch", "--show-current"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function parseGit(words) {
  const start = words.findIndex((word) => !/^\w+=/.test(word));
  if (words[start] !== "git") return null;
  let directory;
  let i = start + 1;
  while (words[i]?.startsWith("-")) {
    if (words[i] === "-C") directory = words[i + 1];
    i += GIT_OPTIONS_WITH_VALUE.has(words[i]) ? 2 : 1;
  }
  return { directory, subcommand: words[i], args: words.slice(i + 1) };
}

function checkPush(args, branch) {
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (PUSH_OPTIONS_WITH_VALUE.has(arg)) i++;
    else if (arg.startsWith("--force") || /^-[a-zA-Z]*f/.test(arg)) {
      block("forced pushes are not allowed here. Ask the user to run it.");
    } else if (["--all", "--branches", "--mirror"].includes(arg)) {
      block(
        `\`git push ${arg}\` would include \`dev\`. Push one branch by name.`,
      );
    } else if (!arg.startsWith("-")) positional.push(arg);
  }

  const refspecs = positional.slice(1);
  if (refspecs.some((ref) => ref.startsWith("+"))) {
    block("a `+` refspec is a forced push. Ask the user to run it.");
  }
  const targets = (refspecs.length > 0 ? refspecs : ["HEAD"]).map((ref) => {
    const target = ref.split(":").at(-1).replace("refs/heads/", "");
    return target === "HEAD" || target === "@" ? branch : target;
  });
  const hit = targets.find((target) => PROTECTED.has(target));
  if (hit) {
    block(
      `this pushes straight to \`${hit}\`. \`dev\` is production, and both branches take changes by pull request only. Push a feature branch and open a PR with \`--base dev\`, or give the user the command to run.`,
    );
  }
}

const { tool_input: input, cwd } = JSON.parse(readFileSync(0, "utf8"));
let directory = cwd ?? process.cwd();
let switchedTo;

for (const words of splitCommands(input.command ?? "")) {
  if (words[0] === "cd" && words[1]) {
    directory = resolve(directory, words[1]);
    switchedTo = undefined;
    continue;
  }
  const git = parseGit(words);
  if (!git) continue;
  if (["switch", "checkout"].includes(git.subcommand)) {
    // The hook runs before the command does, so git still reports the old branch.
    const create = git.args.findIndex((arg) => /^-[bBcC]$/.test(arg));
    switchedTo =
      create >= 0
        ? git.args[create + 1]
        : git.args.includes("--")
          ? switchedTo
          : (git.args.find((arg) => !arg.startsWith("-")) ?? switchedTo);
  }
  if (git.subcommand === "push") {
    const from = git.directory ? resolve(directory, git.directory) : directory;
    checkPush(git.args, switchedTo ?? currentBranch(from));
  }
}
