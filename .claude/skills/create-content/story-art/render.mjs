// node render.mjs <story.py> <out folder> [--still]
// Each page becomes a looping animated WebP, each cover a PNG, plus sheet.png with the first frame of all of them.
// --still draws only the first frame: use it while composing, it takes seconds.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const sharp = createRequire(
  join(here, "../../../../node_modules/.pnpm/node_modules/"),
)("sharp");

const FRAMES = 32;
const FRAME_MS = 100;
const PAGE_PX = 720;
const COVER_PX = 1280;
/** A child's phone loads one of these per page. */
const MAX_KB = 650;

const isStill = process.argv.includes("--still");
const [script, out] = process.argv.slice(2).filter((one) => one !== "--still");
if (!script || !out)
  throw new Error("Usage: node render.mjs <story.py> <out folder> [--still]");

const frames = mkdtempSync(join(tmpdir(), "story-art-"));
mkdirSync(out, { recursive: true });
try {
  execFileSync(
    "python3",
    [join(here, "frames.py"), script, frames, String(isStill ? 1 : FRAMES)],
    { stdio: "inherit", env: { ...process.env, PYTHONPATH: here } },
  );
  const pages = Map.groupBy(readdirSync(frames).sort(), (file) =>
    file.replace(/-\d+\.svg$/, ""),
  );
  const tiles = [];
  for (const [name, files] of pages) {
    const isCover = name.startsWith("cover");
    const pngs = await Promise.all(
      files.map((file) =>
        sharp(join(frames, file))
          .resize({ width: isCover ? COVER_PX : PAGE_PX })
          .png()
          .toBuffer(),
      ),
    );
    if (isCover) {
      await sharp(pngs[0])
        .png({ palette: true })
        .toFile(join(out, `${name}.png`));
    } else if (!isStill) {
      const file = join(out, `${name}.webp`);
      await sharp(pngs, { join: { animated: true } })
        .webp({
          quality: 58,
          effort: 5,
          loop: 0,
          delay: pngs.map(() => FRAME_MS),
        })
        .toFile(file);
      const kb = Math.round(statSync(file).size / 1024);
      console.log(
        `${name}: ${kb} KB${kb > MAX_KB ? " — too heavy, move less of the page" : ""}`,
      );
    }
    tiles.push({
      input: await sharp(pngs[0])
        .resize(480, 480, { fit: "contain", background: "#fff" })
        .toBuffer(),
      left: (tiles.length % 3) * 490,
      top: Math.floor(tiles.length / 3) * 490,
    });
  }
  await sharp({
    create: {
      width: 1470,
      height: Math.ceil(tiles.length / 3) * 490,
      channels: 3,
      background: "#999",
    },
  })
    .composite(tiles)
    .png()
    .toFile(join(out, "sheet.png"));
} finally {
  rmSync(frames, { recursive: true });
}
