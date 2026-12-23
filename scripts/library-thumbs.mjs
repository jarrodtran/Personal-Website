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
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const library = JSON.parse(
  readFileSync(new URL("content/library.json", root), "utf8"),
);
const coversDir = new URL("public/library/covers/", root);
const thumbsDir = new URL("spine/", coversDir);
const force = process.argv.includes("--force");

/** Tall enough for the largest spine (about 250px) on a 1.5x screen. */
const THUMB_HEIGHT = 360;

function thumbName(cover) {
  return cover.replace(/\.jpg$/, ".webp");
}

mkdirSync(thumbsDir, { recursive: true });
const wanted = new Set();
let made = 0;
for (const book of library.books) {
  if (!book.cover) continue;
  const name = thumbName(book.cover);
  wanted.add(name);
  const target = new URL(name, thumbsDir);
  if (!force && existsSync(target)) continue;
  await sharp(readFileSync(new URL(book.cover, coversDir)))
    .resize({ height: THUMB_HEIGHT })
    .webp({ quality: 70, effort: 6 })
    .toFile(target.pathname);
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
