// Writes a small WebP of each cover for the shelf spines, under
// public/library/covers/spine/. A spine shows a 50px slice of its cover under
// a color wash, so the full 333x500 JPEG (about 40 kB) is wasted there; the
// thumbnail is about a fifth of that. The full JPEG stays for the cover grid
// and the book dialog.
//
//   pnpm library:thumbs            # covers with no thumbnail yet
//   pnpm library:thumbs --force    # rebuild every thumbnail
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const coversDir = new URL("public/library/covers/", root);
const thumbsDir = new URL("spine/", coversDir);

/** Tall enough for the largest spine (about 250px) on a 1.5x screen. */
const THUMB_HEIGHT = 360;

function thumbName(cover) {
  return cover.replace(/\.jpg$/, ".webp");
}

/** Writes the spine thumbnail for one cover file name ("slug.jpg"). */
export async function writeSpineThumb(cover) {
  mkdirSync(thumbsDir, { recursive: true });
  await sharp(readFileSync(new URL(cover, coversDir)))
    .resize({ height: THUMB_HEIGHT })
    .webp({ quality: 70, effort: 6 })
    .toFile(new URL(thumbName(cover), thumbsDir).pathname);
}

async function main() {
  const library = JSON.parse(
    readFileSync(new URL("content/library.json", root), "utf8"),
  );
  const force = process.argv.includes("--force");
  mkdirSync(thumbsDir, { recursive: true });
  const wanted = new Set();
  let made = 0;
  for (const book of library.books) {
    if (!book.cover) continue;
    const name = thumbName(book.cover);
    wanted.add(name);
    if (!force && existsSync(new URL(name, thumbsDir))) continue;
    await writeSpineThumb(book.cover);
    made += 1;
  }

  // Drop thumbnails whose cover is gone, so the folder matches the library.
  let removed = 0;
  for (const name of readdirSync(thumbsDir)) {
    if (!wanted.has(name)) {
      rmSync(new URL(name, thumbsDir));
      removed += 1;
    }
  }
  console.log(
    `library:thumbs: ${made} written, ${removed} removed, ${wanted.size} in all`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
