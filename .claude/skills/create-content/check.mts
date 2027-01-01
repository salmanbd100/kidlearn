// Checks draft files with the loader's own rules, without a database, so several lesson writers can run it at once.
//   pnpm --filter server exec tsx ../../.claude/skills/create-content/check.mts content/drafts/<slug>.json
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rules = new URL(
  "../../../apps/server/src/scripts/content/",
  import.meta.url,
);
const { checkDraft } = await import(new URL("draft-schema.ts", rules).href);
const { locateImages } = await import(new URL("local-images.ts", rules).href);

// pnpm runs this from apps/server, so a path is read from the repo root instead.
const root = fileURLToPath(new URL("../../../", import.meta.url));
const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Name at least one draft file.");
  process.exitCode = 1;
}
for (const name of files) {
  const file = resolve(root, name);
  const located = locateImages(
    JSON.parse(readFileSync(file, "utf8")),
    dirname(file),
  );
  const checked = checkDraft(located.value);
  const problems = [
    ...located.problems,
    ...(checked.ok ? [] : checked.problems),
  ];
  if (problems.length > 0) process.exitCode = 1;
  console.log(
    problems.length > 0
      ? `${name}:\n  - ${problems.join("\n  - ")}`
      : `${name}: OK, ${located.images.size} pictures found`,
  );
}
