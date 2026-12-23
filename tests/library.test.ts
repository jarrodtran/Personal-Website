import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  booksByRecency,
  coverPath,
  currentlyReading,
  libraryBooks,
  libraryCategories,
  readingSlugs,
  spineCoverPath,
} from "@/content/library";
import {
  authorSortKey,
  footLabel,
  groupByCategory,
  matchesQuery,
  sortBooks,
  SPINE_FALLBACK,
  spineInk,
  spineLook,
  spineTurn,
  type ShelfBook,
} from "@/lib/library";
import { contrastRatio } from "@/lib/theme";
import {
  bannedHits,
  cleanText,
  coverUrl,
  guessCategory,
  rankMatches,
  slugify,
  titleMatches,
} from "../scripts/add-book.mjs";
import {
  COVER_HEIGHT,
  coverProblem,
  gatherCandidates,
  measureCover,
  rankCandidates,
  saveCover,
} from "../scripts/covers.mjs";

const shelf = (title: string, author: string, order: number): ShelfBook => ({
  slug: slugify(title),
  title,
  author,
  category: "c",
  order,
});

describe("library UI helpers", () => {
  const books = [
    shelf("The Prince", "Niccolò Machiavelli", 2),
    shelf("Atomic Habits", "James Clear", 0),
    shelf("Extreme Ownership", "Jocko Willink and Leif Babin", 1),
  ];

  it("searches title and author, ignoring case and accents", () => {
    expect(
      books.filter((b) => matchesQuery(b, "niccolo")).map((b) => b.title),
    ).toEqual(["The Prince"]);
    expect(books.filter((b) => matchesQuery(b, "HABITS clear")).length).toBe(1);
    expect(books.filter((b) => matchesQuery(b, "  ")).length).toBe(3);
  });

  it("sorts by title without articles, by first author's surname, or newest first", () => {
    expect(sortBooks(books, "title").map((b) => b.title)).toEqual([
      "Atomic Habits",
      "Extreme Ownership",
      "The Prince",
    ]);
    expect(sortBooks(books, "author").map((b) => b.title)).toEqual([
      "Atomic Habits",
      "The Prince",
      "Extreme Ownership",
    ]);
    expect(sortBooks(books, "recent").map((b) => b.order)).toEqual([0, 1, 2]);
    expect(authorSortKey("Gyurme Dorje (translator)")).toBe("dorje gyurme");
  });

  it("shelves by section in category order, then author surname, like a bookstore", () => {
    const mixed: ShelfBook[] = [
      { ...shelf("Zero to One", "Peter Thiel", 0), category: "Startups" },
      { ...shelf("Mastery", "Robert Greene", 1), category: "Power" },
      {
        ...shelf("The Hard Thing About Hard Things", "Ben Horowitz", 2),
        category: "Startups",
      },
      { ...shelf("The Prince", "Niccolò Machiavelli", 3), category: "Power" },
    ];
    const sorted = sortBooks(mixed, "category", ["Power", "Startups"]);
    expect(sorted.map((b) => b.title)).toEqual([
      "Mastery",
      "The Prince",
      "The Hard Thing About Hard Things",
      "Zero to One",
    ]);
    expect(
      groupByCategory(sorted).map((g) => [g.category, g.books.length]),
    ).toEqual([
      ["Power", 2],
      ["Startups", 2],
    ]);
  });

  it("uses every category, and no section is empty or holds most of the shelf", () => {
    const used = new Set(libraryBooks.map((book) => book.category));
    expect([...used].sort()).toEqual([...libraryCategories].sort());
    for (const category of libraryCategories) {
      const size = libraryBooks.filter(
        (book) => book.category === category,
      ).length;
      expect(size, category).toBeGreaterThan(0);
      expect(size, category).toBeLessThan(libraryBooks.length / 4);
    }
  });

  it("sizes every spine as a full tap target and the same way each build", () => {
    for (const book of libraryBooks) {
      const look = spineLook(book);
      expect(look.width, book.slug).toBeGreaterThanOrEqual(44);
      expect(look.height, book.slug).toBeGreaterThanOrEqual(44);
      expect(spineLook(book)).toEqual(look);
    }
  });

  it("swings shelf ends open symmetrically and stands the middle straight", () => {
    expect(spineTurn(0)).toBe(0);
    expect(spineTurn(-1)).toBe(-34);
    expect(spineTurn(1)).toBe(34);
    expect(spineTurn(5)).toBe(34);
    expect(spineTurn(-0.5)).toBeCloseTo(-spineTurn(0.5));
  });

  it("prints the first author's surname on the spine foot", () => {
    expect(footLabel("James Clear")).toBe("Clear");
    expect(footLabel("Jocko Willink and Leif Babin")).toBe("Willink");
    expect(footLabel("Jordan B. Peterson")).toBe("Peterson");
    expect(footLabel("Yuval Noah Harari")).toBe("Harari");
    expect(footLabel("Andrew Ross Sorkin")).toBe("Sorkin");
    expect(footLabel("Laura Mae Martin")).toBe("Martin");
    expect(footLabel("Polina Marinova Pompliano")).toBe("Pompliano");
    expect(footLabel("Kai-Fu Lee")).toBe("Lee");
    expect(footLabel("Niccolò Machiavelli")).toBe("Machiavelli");
    expect(footLabel("Jason Fried and David Heinemeier Hansson")).toBe("Fried");
  });

  it("strips parenthetical roles instead of printing translator or editor", () => {
    expect(footLabel("Gyurme Dorje (translator)")).toBe("Dorje");
    expect(footLabel("Jane Doe (editor)")).toBe("Doe");
    expect(footLabel("Ada Lovelace (trans.)")).toBe("Lovelace");
  });

  it("drops generational suffixes so Jr. and III never become the imprint", () => {
    expect(footLabel("Martin Luther King Jr.")).toBe("King");
    expect(footLabel("Martin Luther King, Jr.")).toBe("King");
    expect(footLabel("John Smith III")).toBe("Smith");
    expect(footLabel("John Smith IV")).toBe("Smith");
  });

  it("keeps surname particles on the imprint", () => {
    expect(footLabel("Ludwig van Beethoven")).toBe("van Beethoven");
    expect(footLabel("Gabriel García de la Vega")).toBe("de la Vega");
    expect(footLabel("Vincent van Gogh")).toBe("van Gogh");
  });

  it("shortens institutional authors instead of taking the last word", () => {
    expect(footLabel("Harvard Business Review")).toBe("HBR");
    expect(
      footLabel("Harvard Business Review", "harvard business review"),
    ).toBe("HBR");
  });

  it("keeps two-word unit names when authorSort files the whole name", () => {
    expect(footLabel("Sun Tzu", "sun tzu")).toBe("Sun Tzu");
    expect(footLabel("Dalai Lama", "dalai lama")).toBe("Dalai Lama");
    expect(footLabel("Dr. Rick", "dr rick")).toBe("Dr. Rick");
  });

  it("prints a clean spine foot for every author in the library", () => {
    const special: Record<string, string> = {
      "Harvard Business Review": "HBR",
      "Gyurme Dorje (translator)": "Dorje",
      "Dalai Lama": "Dalai Lama",
      "Sun Tzu": "Sun Tzu",
      "Dr. Rick": "Dr. Rick",
    };
    const bannedFoot = /^(REVIEW|TRANSLATOR|EDITOR|JR\.?|SR\.?|II|III|IV)$/i;
    for (const book of libraryBooks) {
      const label = footLabel(book.author, book.authorSort);
      expect(label.trim(), book.slug).not.toBe("");
      expect(label, book.slug).not.toMatch(/[()]/);
      expect(label, book.slug).not.toMatch(bannedFoot);
      if (book.author in special) {
        expect(label, book.slug).toBe(special[book.author]);
      }
    }
  });
});

const root = path.resolve(__dirname, "..");
const coversDir = path.join(root, "public/library/covers");

describe("library data", () => {
  it("has books, each with a unique slug and a known category", () => {
    expect(libraryBooks.length).toBeGreaterThan(0);
    const slugs = libraryBooks.map((book) => book.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const book of libraryBooks) {
      expect(book.slug, book.title).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(libraryCategories, book.slug).toContain(book.category);
      expect(book.title.trim(), book.slug).not.toBe("");
      expect(book.author.trim(), book.slug).not.toBe("");
      expect(book.added, book.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("ships a real JPEG for every cover it names", () => {
    for (const book of libraryBooks) {
      if (!book.cover) continue;
      expect(book.cover, book.slug).toBe(`${book.slug}.jpg`);
      const file = path.join(coversDir, book.cover);
      expect(existsSync(file), file).toBe(true);
      const bytes = readFileSync(file);
      expect([...bytes.subarray(0, 3)], book.cover).toEqual([0xff, 0xd8, 0xff]);
    }
  });

  it("keeps each cover JPEG under 80 KB", () => {
    const maxBytes = 80 * 1024;
    const heavy = libraryBooks.flatMap((book) => {
      if (!book.cover) return [];
      const size = readFileSync(path.join(coversDir, book.cover)).byteLength;
      return size > maxBytes ? [`${book.cover} ${size}`] : [];
    });
    expect(heavy).toEqual([]);
  });

  it("ships a small WebP spine thumbnail for every cover, and no strays", () => {
    const thumbsDir = path.join(coversDir, "spine");
    const maxBytes = 32 * 1024;
    const expected = new Set<string>();
    for (const book of libraryBooks) {
      const thumb = spineCoverPath(book);
      if (!book.cover) {
        expect(thumb, book.slug).toBeUndefined();
        continue;
      }
      expect(thumb, book.slug).toBe(`/library/covers/spine/${book.slug}.webp`);
      const file = path.join(root, "public", thumb ?? "");
      expect(existsSync(file), `${file}: run pnpm library:thumbs`).toBe(true);
      const bytes = readFileSync(file);
      expect(bytes.subarray(8, 12).toString("ascii"), file).toBe("WEBP");
      expect(bytes.byteLength, file).toBeLessThanOrEqual(maxBytes);
      expected.add(`${book.slug}.webp`);
    }
    expect(new Set(readdirSync(thumbsDir))).toEqual(expected);
  });

  it("records where each cover came from, so a rebuild gets the same image", () => {
    for (const book of libraryBooks) {
      if (!book.cover) continue;
      expect(book.coverRef, book.slug).toMatch(
        /^(ol:\d+|isbn:\d+|apple:https:\/\/|url:https:\/\/)/,
      );
      expect(coverUrl(book.coverRef ?? "")).toMatch(/^https:\/\//);
    }
  });

  it("gives spines readable ink: at least 4.5:1 on every sampled color", () => {
    for (const book of libraryBooks) {
      const color = book.color ?? SPINE_FALLBACK;
      expect(color, book.slug).toMatch(/^#[0-9a-f]{6}$/);
      expect(
        contrastRatio(color, spineInk(color)),
        `${book.slug} ${color}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps years plausible and Open Library keys well formed", () => {
    for (const book of libraryBooks) {
      if (book.year !== undefined) {
        expect(book.year, book.slug).toBeGreaterThanOrEqual(1400);
        expect(book.year, book.slug).toBeLessThanOrEqual(
          new Date().getFullYear(),
        );
      }
      if (book.olKey)
        expect(book.olKey, book.slug).toMatch(/^\/works\/OL\d+W$/);
    }
  });

  // Book text renders on / and /library/, which the banned-copy scan reads.
  it("keeps banned phrases and dashes out of titles and authors", () => {
    const hits = libraryBooks.flatMap((book) =>
      bannedHits(`${book.title}\n${book.author}`).map(
        (phrase: string) => `${book.slug}: ${phrase}`,
      ),
    );
    expect(hits).toEqual([]);
  });

  it("names only shelved books as currently reading, in the order listed", () => {
    expect(currentlyReading().map((book) => book.slug)).toEqual([
      ...readingSlugs,
    ]);
    const [first, second] = libraryBooks;
    expect(
      currentlyReading(libraryBooks, [second.slug, first.slug, "not-a-book"]),
    ).toEqual([second, first]);
  });

  it("lists newer additions first and builds root-relative cover paths", () => {
    const newest = booksByRecency([
      {
        slug: "a",
        title: "A",
        author: "X",
        category: "c",
        added: "2026-01-01",
      },
      {
        slug: "b",
        title: "B",
        author: "X",
        category: "c",
        added: "2026-02-01",
      },
      {
        slug: "c",
        title: "C",
        author: "X",
        category: "c",
        added: "2026-02-01",
      },
    ]).map((book) => book.slug);
    expect(newest).toEqual(["c", "b", "a"]);
    expect(
      coverPath({
        slug: "a",
        title: "A",
        author: "X",
        category: "c",
        added: "2026-01-01",
        cover: "a.jpg",
      }),
    ).toBe("/library/covers/a.jpg");
    expect(
      coverPath({
        slug: "a",
        title: "A",
        author: "X",
        category: "c",
        added: "2026-01-01",
      }),
    ).toBeUndefined();
  });
});

describe("add-book helpers", () => {
  it("slugs titles and strips accents", () => {
    expect(slugify("Runnin' Down a Dream")).toBe("runnin-down-a-dream");
    expect(slugify("The Prince by Niccolò")).toBe("the-prince-by-niccolo");
  });

  it("turns en and em dashes into colons so builds stay clean", () => {
    expect(cleanText("Zero to One — Notes on Startups")).toBe(
      "Zero to One: Notes on Startups",
    );
    expect(cleanText("A–B")).toBe("A: B");
  });

  it("flags banned phrases case-insensitively", () => {
    expect(bannedHits("Elevate Your Game")).toContain("elevate");
    expect(bannedHits("Atomic Habits")).toEqual([]);
  });

  it("prefers an exact title match that has a cover", () => {
    const ranked = rankMatches(
      [
        { title: "Sapiens Graphic Novel", cover_i: 1 },
        { title: "Sapiens", cover_i: undefined },
        { title: "Sapiens", cover_i: 2 },
      ],
      "Sapiens",
    );
    expect(ranked[0].cover_i).toBe(2);
  });

  it("matches longer edition titles, and a typed subtitle must match too", () => {
    expect(
      titleMatches("The Gulag Archipelago 1918-1956", "The Gulag Archipelago"),
    ).toBe(true);
    expect(titleMatches("Leadership", "Leadership Plain and Simple")).toBe(
      true,
    );
    expect(titleMatches("Principles", "Principles: Your Guided Journal")).toBe(
      false,
    );
    expect(titleMatches("Mobile Banking", "Mobilize")).toBe(false);
  });

  it("guesses a category from subjects and falls back to the first", () => {
    expect(
      guessCategory(["Investments", "Finance, Personal"], libraryCategories),
    ).toBe("Money & Markets");
    expect(guessCategory([], libraryCategories)).toBe(libraryCategories[0]);
  });
});

/** A solid JPEG of the given size, optionally inside a white margin. */
async function fakeCover(width: number, height: number, margin = 0) {
  const inner = await sharp({
    create: { width, height, channels: 3, background: "#204060" },
  })
    .png()
    .toBuffer();
  return sharp({
    create: {
      width: width + margin * 2,
      height: height + margin * 2,
      channels: 3,
      background: "#ffffff",
    },
  })
    .composite([{ input: inner, left: margin, top: margin }])
    .jpeg()
    .toBuffer();
}

describe("cover quality", () => {
  it("turns away square audiobook art, slivers and thumbnails", () => {
    expect(coverProblem({ width: 333, height: 500 })).toBe("");
    expect(coverProblem({ width: 400, height: 600 })).toBe("");
    expect(coverProblem({ width: 500, height: 500 })).toMatch(/too wide/);
    expect(coverProblem({ width: 200, height: 500 })).toMatch(/too narrow/);
    expect(coverProblem({ width: 128, height: 192 })).toMatch(/too small/);
  });

  it("fetches only from each source's own host and id shape", () => {
    expect(coverUrl("ol:123")).toMatch(/^https:\/\/covers\.openlibrary\.org\//);
    expect(coverUrl("apple:https://is4-ssl.mzstatic.com/a/b")).toBe(
      "https://is4-ssl.mzstatic.com/a/b/600x900bb.jpg",
    );
    expect(() => coverUrl("ol:../x")).toThrow();
    expect(() => coverUrl("isbn:abc")).toThrow();
    expect(() => coverUrl("apple:https://example.com/a")).toThrow();
    expect(() => coverUrl("url:http://example.com/a.jpg")).toThrow();
  });

  it("ranks passing covers first, then the sharper one, then source order", () => {
    const ranked = rankCandidates([
      { ref: "ol:1", width: 500, height: 500, problem: "too wide" },
      { ref: "ol:2", width: 300, height: 450, problem: "" },
      { ref: "apple:x", width: 700, height: 1050, problem: "" },
      { ref: "apple:y", width: 800, height: 1200, problem: "" },
    ]);
    // apple:x and apple:y are both past the point where size shows.
    expect(ranked.map((c) => c.ref)).toEqual([
      "apple:x",
      "apple:y",
      "ol:2",
      "ol:1",
    ]);
  });

  it("trims a white margin when that makes the cover pass", async () => {
    const bytes = await fakeCover(300, 450, 250);
    const measured = await measureCover("url:https://example.com/a.jpg", {
      fetchImpl: async () => bytes,
    });
    expect(measured?.problem).toBe("");
    expect(measured?.trimmed).toBe(true);
    expect(measured?.height).toBeGreaterThanOrEqual(448);
  });

  it("skips placeholders and picks the best of several sources", async () => {
    const covers: Record<string, Buffer | null> = {
      "https://covers.openlibrary.org/b/id/1-L.jpg?default=false":
        await fakeCover(500, 500),
      "https://covers.openlibrary.org/b/isbn/9780000000000-L.jpg?default=false":
        Buffer.from("tiny"),
      "https://is1-ssl.mzstatic.com/art/600x900bb.jpg": await fakeCover(
        600,
        900,
      ),
    };
    const [best, ...rest] = await gatherCandidates(
      [
        "ol:1",
        "isbn:9780000000000",
        "apple:https://is1-ssl.mzstatic.com/art",
        "ol:1",
      ],
      { fetchImpl: async (url: string) => covers[url] ?? null, pause: 0 },
    );
    expect(best.ref).toBe("apple:https://is1-ssl.mzstatic.com/art");
    expect(rest.map((c) => c.ref)).toEqual(["ol:1"]);
  });

  it("saves covers at one height without enlarging small ones", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "covers-"));
    await saveCover(await fakeCover(800, 1200), path.join(dir, "big.jpg"));
    await saveCover(await fakeCover(200, 300), path.join(dir, "small.jpg"));
    const big = await sharp(path.join(dir, "big.jpg")).metadata();
    const small = await sharp(path.join(dir, "small.jpg")).metadata();
    expect([big.width, big.height]).toEqual([333, COVER_HEIGHT]);
    expect(small.height).toBe(300);
  });
});
