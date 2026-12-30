import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

/** Git-ignored with the drafts themselves: it describes this computer's database. */
export const WAITING_FOLDER = fileURLToPath(
  new URL("../../../../../content/drafts/.to-publish/", import.meta.url),
);

const WaitingSchema = z.object({
  kind: z.enum(["lesson", "story"]),
  id: z.string(),
  slug: z.string(),
});
export type Waiting = z.infer<typeof WaitingSchema>;

/** One file each, so loads running side by side cannot overwrite each other's entry. */
const fileOf = (id: string, folder: string) => join(folder, `${id}.json`);

/** Remembers content `--to-draft` took back, for `content:publish`. */
export function addWaiting(
  { kind, id, slug }: Waiting,
  folder = WAITING_FOLDER,
): void {
  mkdirSync(folder, { recursive: true });
  writeFileSync(fileOf(id, folder), JSON.stringify({ kind, id, slug }));
}

export function removeWaiting(id: string, folder = WAITING_FOLDER): void {
  rmSync(fileOf(id, folder), { force: true });
}

export function readWaiting(folder = WAITING_FOLDER): Waiting[] {
  mkdirSync(folder, { recursive: true });
  return readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .map((name) =>
      WaitingSchema.parse(JSON.parse(readFileSync(join(folder, name), "utf8"))),
    )
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
