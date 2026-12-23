// Cover candidates, quality checks and the saved JPEG for scripts/add-book.mjs.
//
// Every source is asked for its covers, each image is downloaded and
// measured, and the best one is saved. A cover passes when it is book-shaped
// (2:3 give or take) and tall enough to stay sharp in the dialog. That turns
// away square audiobook art, which the 2:3 frame crops to its middle, and the
// 120px thumbnails some records carry. Saved covers are resized to one size
// and re-encoded, so each weighs about the same.
import { writeFileSync } from "node:fs";
import sharp from "sharp";

/**
 * @typedef {object} Candidate
 * @property {string} ref Where the cover came from (see coverUrl).
 * @property {Buffer} [bytes] The image, trimmed when `trimmed` is set.
 * @property {number} width
 * @property {number} height
 * @property {string} problem Why it fails the check, or "" when it passes.
 * @property {boolean} [trimmed] A plain margin was cut off.
 */
/**
 * @typedef {object} FetchOptions
 * @property {string} [userAgent]
 * @property {(url: string, userAgent?: string) => Promise<Buffer | null>} [fetchImpl]
 *   Stands in for the network in tests.
 */

/** Saved height in pixels; width follows the cover (about 333). */
export const COVER_HEIGHT = 500;
/** A cover shorter than this looks soft in the 2:3 dialog frame. */
export const MIN_COVER_HEIGHT = 400;
/** Height over width. Print covers run 1.25 to 1.85; squares are audiobooks. */
export const MIN_RATIO = 1.2;
export const MAX_RATIO = 1.9;

/**
 * Where a cover comes from, stored on the book as `coverRef` so a rebuild
 * fetches the same image: "ol:<cover id>", "isbn:<isbn>", "apple:<artwork
 * url>" (Apple Books, sized on download) or "url:<any https image>".
 */
export function coverUrl(ref) {
  const [kind, ...rest] = ref.split(":");
  const value = rest.join(":");
  // Refs come from content/library.json, so each kind is held to the shape
  // its source uses before anything is fetched.
  if (kind === "ol" && /^\d+$/.test(value)) {
    return `https://covers.openlibrary.org/b/id/${value}-L.jpg?default=false`;
  }
  if (kind === "isbn" && /^\d{9}[\dX]$|^\d{13}$/.test(value)) {
    return `https://covers.openlibrary.org/b/isbn/${value}-L.jpg?default=false`;
  }
  // Apple fits the artwork inside the box, keeping its shape.
  if (
    kind === "apple" &&
    /^https:\/\/[a-z0-9-]+\.mzstatic\.com\//.test(value)
  ) {
    return `${value}/600x900bb.jpg`;
  }
  // Typed by hand with --cover-url, so any https image.
  if (kind === "url" && value.startsWith("https://")) return value;
  throw new Error(`unknown cover ref "${ref}"`);
}

/** Why a cover of this size would be turned away, or "" when it is fine. */
export function coverProblem({ width, height }) {
  if (!width || !height) return "unreadable";
  const ratio = height / width;
  if (ratio < MIN_RATIO) return `too wide (${width}x${height})`;
  if (ratio > MAX_RATIO) return `too narrow (${width}x${height})`;
  if (height < MIN_COVER_HEIGHT) return `too small (${width}x${height})`;
  return "";
}

/**
 * Ranks measured candidates: passing covers first, then the taller (sharper)
 * one, up to twice the saved height where extra pixels stop showing. Ties
 * keep source order, so Open Library wins over Apple Books when both pass.
 * @param {Candidate[]} candidates
 * @returns {Candidate[]}
 */
export function rankCandidates(candidates) {
  const usable = (height) => Math.min(height, COVER_HEIGHT * 2);
  return candidates
    .map((candidate, index) => ({ candidate, index }))
    .sort(
      (a, b) =>
        Number(Boolean(a.candidate.problem)) -
          Number(Boolean(b.candidate.problem)) ||
        usable(b.candidate.height) - usable(a.candidate.height) ||
        a.index - b.index,
    )
    .map(({ candidate }) => candidate);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchBytes(url, userAgent) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": userAgent },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      if (response.status < 500 && response.status !== 429) return null;
    } catch {
      // Network errors get one retry, then count as no cover.
    }
    await sleep(1500);
  }
  return null;
}

/**
 * Downloads and measures one cover. Some covers sit on a plain white or
 * black margin (a photo of the book, a padded scan); the margin is trimmed
 * when that is what makes the cover pass.
 * @param {string} ref
 * @param {FetchOptions} [options]
 * @returns {Promise<Candidate | null>}
 */
export async function measureCover(ref, { userAgent, fetchImpl } = {}) {
  const bytes = await (fetchImpl ?? fetchBytes)(coverUrl(ref), userAgent);
  // Open Library and Apple send a tiny placeholder for a missing cover.
  if (!bytes || bytes.length < 1500) return null;
  let image;
  try {
    const { width, height } = await sharp(bytes).metadata();
    image = { width, height, problem: coverProblem({ width, height }) };
  } catch {
    return null;
  }
  if (image.problem) {
    try {
      const { data, info } = await sharp(bytes)
        .trim({ threshold: 24 })
        .toBuffer({ resolveWithObject: true });
      const trimmed = { width: info.width, height: info.height };
      if (!coverProblem(trimmed)) {
        return { ref, bytes: data, ...trimmed, problem: "", trimmed: true };
      }
    } catch {
      // A blank image cannot be trimmed; keep the untrimmed measurement.
    }
  }
  return { ref, bytes, ...image };
}

/**
 * Saves a cover as one-size JPEG, so file weight is even across the shelf.
 * @param {Buffer} bytes
 * @param {string | URL} file
 */
export async function saveCover(bytes, file) {
  const jpeg = await sharp(bytes)
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize({ height: COVER_HEIGHT, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
  writeFileSync(file, jpeg);
  return jpeg.length;
}

/**
 * Measures each ref in turn and returns them best first. Duplicate refs are
 * skipped. Stops early once `enough` passing covers are in hand.
 * @param {(string | undefined | false)[]} refs
 * @param {FetchOptions & { enough?: number, pause?: number }} [options]
 * @returns {Promise<Candidate[]>}
 */
export async function gatherCandidates(
  refs,
  { userAgent, fetchImpl, enough = 3, pause = 250 } = {},
) {
  const seen = new Set();
  const measured = [];
  for (const ref of refs) {
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    const candidate = await measureCover(ref, { userAgent, fetchImpl });
    if (candidate) measured.push(candidate);
    if (measured.filter((c) => !c.problem).length >= enough) break;
    if (pause) await sleep(pause);
  }
  return rankCandidates(measured);
}
