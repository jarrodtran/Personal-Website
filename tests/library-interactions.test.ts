import axe from "axe-core";
import type { Browser, Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  collectLayoutViolations,
  engine,
  formatLayoutFailure,
  requireOutBuild,
  settleLayoutPage,
  startOutServer,
  chooseTheme,
  type ColorScheme,
  type TextScale,
} from "./browser-layout";

requireOutBuild("library interactions test needs a production build in out/");

/**
 * The layout and axe gates load /library/ in its default state: the shelf,
 * dialog closed. This covers the states they never see: the shelf after a
 * click, the open book panel, the deep link from the home page, and search.
 */
describe("library interactions", { timeout: 30_000 }, () => {
  let origin = "";
  let close = async () => {};
  let browser: Browser;

  beforeAll(async () => {
    const server = await startOutServer();
    origin = server.origin;
    close = server.close;
    browser = await engine.launch();
  });

  afterAll(async () => {
    await browser.close();
    await close();
  });

  async function open(
    width: number,
    colorScheme: ColorScheme,
    textScale: TextScale,
    hash = "",
  ): Promise<Page> {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      colorScheme,
    });
    await chooseTheme(page, colorScheme);
    await page.goto(`${origin}/library/${hash}`, { waitUntil: "networkidle" });
    await settleLayoutPage(page, colorScheme, textScale);
    return page;
  }

  // rule:tap-targets-44px
  // rule:no-horizontal-overflow
  it("keeps the shelf, the open panel, and the covers grid inside the viewport with 44px targets", async () => {
    const failures: string[] = [];
    for (const width of [320, 390, 1280]) {
      for (const textScale of [100, 200] as const) {
        for (const colorScheme of ["light", "dark"] as const) {
          const page = await open(width, colorScheme, textScale);
          try {
            await page.getByRole("button", { name: "Shelf" }).click();
            await page.waitForSelector("ul[data-shelf]");
            for (const violation of await page.evaluate(
              collectLayoutViolations,
            )) {
              failures.push(
                formatLayoutFailure(
                  "/library/ shelf",
                  width,
                  textScale,
                  colorScheme,
                  violation,
                ),
              );
            }
            await page.locator("ul[data-shelf] a").first().click();
            await page.waitForSelector("dialog[open]");
            // The click leaves the mouse on the book, and WebKit can keep its
            // hover card up for a moment after the panel covers the shelf.
            await page.mouse.move(0, 0);
            await expect
              .poll(() =>
                page
                  .locator("ul[data-shelf] a ~ span:last-child")
                  .filter({ visible: true })
                  .count(),
              )
              .toBe(0);
            for (const violation of await page.evaluate(
              collectLayoutViolations,
            )) {
              failures.push(
                formatLayoutFailure(
                  "/library/ panel",
                  width,
                  textScale,
                  colorScheme,
                  violation,
                ),
              );
            }
            await page.keyboard.press("Escape");
            await page.waitForSelector("dialog[open]", { state: "detached" });
            await page.getByRole("button", { name: "Covers" }).click();
            await expect
              .poll(() => page.locator("ul[data-shelf]").count())
              .toBe(0);
            for (const violation of await page.evaluate(
              collectLayoutViolations,
            )) {
              failures.push(
                formatLayoutFailure(
                  "/library/ covers",
                  width,
                  textScale,
                  colorScheme,
                  violation,
                ),
              );
            }
          } finally {
            await page.close();
          }
        }
      }
    }
    expect(failures).toEqual([]);
  }, 240_000);

  it("opens a book from its #book- link, steps through books, and clears the hash on close", async () => {
    const page = await open(390, "light", 100, "#book-atomic-habits");
    try {
      const dialog = page.locator("dialog[open]");
      await expect
        .poll(() => dialog.locator("h2").textContent())
        .toBe("Atomic Habits");
      await page.getByRole("button", { name: "Next" }).click();
      const next = await dialog.locator("h2").textContent();
      expect(next).not.toBe("Atomic Habits");
      // page.url() can lag history.replaceState; read the hash from the page.
      expect(await page.evaluate(() => location.hash)).toMatch(
        /^#book-[a-z0-9-]+$/,
      );
      await page.keyboard.press("ArrowLeft");
      await expect
        .poll(() => dialog.locator("h2").textContent())
        .toBe("Atomic Habits");
      await page.keyboard.press("Escape");
      await expect.poll(() => page.locator("dialog[open]").count()).toBe(0);
      await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
    } finally {
      await page.close();
    }
  });

  it("shows the shelf, with no book open, for a mangled book link", async () => {
    const page = await open(390, "light", 100, "#book-%");
    try {
      expect(await page.locator("ul[data-shelf] a").count()).toBeGreaterThan(0);
      expect(await page.locator("dialog[open]").count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  it("walks the shelf by keyboard, names each step, and returns focus to the last book shown", async () => {
    for (const width of [390, 1280]) {
      for (const close of ["Escape", "Close"] as const) {
        const page = await browser.newPage({
          viewport: { width, height: 844 },
          reducedMotion: "reduce",
        });
        try {
          await page.goto(`${origin}/library/`, { waitUntil: "networkidle" });
          const books = page.locator("ul[data-shelf] a");
          await books.first().focus();
          await page.keyboard.press("ArrowRight");
          await page.keyboard.press("ArrowRight");
          await page.keyboard.press("Enter");
          const dialog = page.locator("dialog[open]");
          await dialog.waitFor();
          await page.keyboard.press("ArrowRight");
          const title = (await dialog.locator("h2").textContent()) ?? "";
          const author = await page.evaluate(
            () =>
              document.querySelector("dialog h2")?.nextElementSibling
                ?.textContent ?? "",
          );
          // The step is announced by title, not only by its position.
          await expect
            .poll(() =>
              dialog
                .locator("[aria-live]")
                .evaluateAll((nodes) =>
                  nodes.map((node) => node.textContent ?? "").join(" "),
                ),
            )
            .toContain(title);
          if (close === "Escape") await page.keyboard.press("Escape");
          else await dialog.getByRole("button", { name: "Close" }).click();
          await expect.poll(() => page.locator("dialog[open]").count()).toBe(0);
          // Focus lands on the book that was showing, on screen.
          await expect
            .poll(() =>
              page.evaluate(() =>
                document.activeElement?.getAttribute("aria-label"),
              ),
            )
            .toBe(`${title} by ${author}`);
          const box = await page.evaluate(() => {
            const r = document.activeElement!.getBoundingClientRect();
            return { left: r.left, right: r.right, vw: innerWidth };
          });
          expect(box.left, `${width} ${close}`).toBeGreaterThanOrEqual(0);
          expect(box.right, `${width} ${close}`).toBeLessThanOrEqual(box.vw);
        } finally {
          await page.close();
        }
      }
    }
  }, 120_000);

  it("moves the shelf with the arrow buttons and stops at the start", async () => {
    const page = await open(1280, "light", 100);
    try {
      const left = page.getByRole("button", { name: "Books to the left" });
      const right = page.getByRole("button", { name: "Books to the right" });
      const scrolled = () =>
        page.locator("ul[data-shelf]").evaluate((shelf) => shelf.scrollLeft);
      expect(await left.getAttribute("aria-disabled")).toBe("true");
      await right.click();
      await expect.poll(scrolled).toBeGreaterThan(500);
      await expect.poll(() => left.getAttribute("aria-disabled")).toBe("false");
      await left.click();
      await expect.poll(scrolled).toBe(0);
      await expect.poll(() => left.getAttribute("aria-disabled")).toBe("true");
    } finally {
      await page.close();
    }
  });

  it("filters by search and by category, and remembers the view choice", async () => {
    const page = await open(390, "light", 100);
    try {
      await page.getByLabel("Search titles and authors").fill("peterson");
      await expect
        .poll(() => page.locator('p[aria-live="polite"]').first().textContent())
        .toMatch(/^4 books/);
      await page.getByLabel("Search titles and authors").fill("");
      await page
        .getByLabel("Category", { exact: true })
        .selectOption("Fiction");
      await expect
        .poll(() => page.locator('p[aria-live="polite"]').first().textContent())
        .toMatch(/books? in Fiction$/);
      // The shelf is the default, so switch to covers to prove the choice
      // survives a reload, then switch back.
      await page.getByRole("button", { name: "Covers" }).click();
      await expect.poll(() => page.locator("ul[data-shelf]").count()).toBe(0);
      await page.reload({ waitUntil: "networkidle" });
      await expect
        .poll(() =>
          page
            .getByRole("button", { name: "Covers" })
            .getAttribute("aria-pressed"),
        )
        .toBe("true");
      expect(await page.locator("ul[data-shelf]").count()).toBe(0);
      await page.getByRole("button", { name: "Shelf" }).click();
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForSelector("ul[data-shelf]");
      expect(
        await page
          .getByRole("button", { name: "Shelf" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
    } finally {
      await page.close();
    }
  });

  it("opens a book being read now from the top of the page", async () => {
    const page = await open(1280, "dark", 100);
    try {
      const link = page.locator(".now a").first();
      const title = await link.locator("b").textContent();
      await link.click();
      await expect
        .poll(() => page.locator("dialog[open] h2").textContent())
        .toBe(title);
    } finally {
      await page.close();
    }
  });

  it("closes the panel from the Close button and the backdrop, and returns focus to the book", async () => {
    const page = await open(1280, "light", 100);
    try {
      const book = page.locator("ul[data-shelf] a").first();
      await book.focus();
      await page.keyboard.press("Enter");
      await page.waitForSelector("dialog[open]");
      await page.getByRole("button", { name: "Close" }).click();
      await expect.poll(() => page.locator("dialog[open]").count()).toBe(0);
      await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
      await expect
        .poll(() => book.evaluate((link) => link === document.activeElement))
        .toBe(true);

      await book.click();
      await page.waitForSelector("dialog[open]");
      // The corner of the dialog is the blurred backdrop, not the card.
      await page.mouse.click(5, 5);
      await expect.poll(() => page.locator("dialog[open]").count()).toBe(0);
      await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
    } finally {
      await page.close();
    }
  });

  it("steps through only the filtered books and opens a hidden book on its own", async () => {
    const page = await open(390, "light", 100);
    try {
      await page.getByLabel("Search titles and authors").fill("peterson");
      await expect
        .poll(() => page.locator('p[aria-live="polite"]').first().textContent())
        .toMatch(/^4 books/);
      await page.locator("ul[data-shelf] a").first().click();
      const dialog = page.locator("dialog[open]");
      const first = await dialog.locator("h2").textContent();
      await expect.poll(() => dialog.textContent()).toContain("1 of 4");
      const seen = new Set([first]);
      for (let i = 0; i < 4; i++) {
        await page.getByRole("button", { name: "Next" }).click();
        seen.add(await dialog.locator("h2").textContent());
      }
      // Four steps through four books wraps back to the first.
      expect(seen.size).toBe(4);
      expect(await dialog.locator("h2").textContent()).toBe(first);

      // A link to a book the search hides still opens, as a set of one.
      await page.keyboard.press("Escape");
      // The close event clears the hash a moment after the dialog shuts; let
      // React commit the closed state before the next link.
      await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await page.evaluate(() => {
        location.hash = "#book-atomic-habits";
      });
      await expect
        .poll(() => dialog.locator("h2").textContent())
        .toBe("Atomic Habits");
      await expect.poll(() => dialog.textContent()).toContain("1 of 1");
      expect(await page.getByRole("button", { name: "Next" }).count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  it("shows an empty state that clears, and filters with the category pills on wide screens", async () => {
    const page = await open(1280, "light", 100);
    try {
      const summary = page.locator('p[aria-live="polite"]').first();
      const total = (await summary.textContent()) ?? "";
      await page.getByLabel("Search titles and authors").fill("zzzzqqqq");
      await expect
        .poll(() => page.getByText("Nothing on the shelf matches.").count())
        .toBe(1);
      await page
        .getByRole("button", { name: "Clear search and filters" })
        .click();
      await expect.poll(() => summary.textContent()).toBe(total);
      expect(
        await page.getByLabel("Search titles and authors").inputValue(),
      ).toBe("");

      const pills = page.getByRole("group", { name: "Filter by category" });
      const fiction = pills.getByRole("button", { name: /^Fiction\b/ });
      await fiction.click();
      expect(await fiction.getAttribute("aria-pressed")).toBe("true");
      const count = Number(
        (await fiction.locator("span").last().textContent()) ?? "",
      );
      await expect
        .poll(() => summary.textContent())
        .toBe(`${count === 1 ? "1 book" : `${count} books`} in Fiction`);
      await expect
        .poll(() => page.locator("ul[data-shelf] a").count())
        .toBe(count);
      await pills.getByRole("button", { name: /^All\b/ }).click();
      await expect.poll(() => summary.textContent()).toBe(total);
    } finally {
      await page.close();
    }
  });

  it("drops the bookends outside the section sort and moves along the shelf with the arrow keys", async () => {
    const page = await open(1280, "light", 100);
    try {
      await page.getByLabel("Sort", { exact: true }).selectOption("title");
      const names = await page
        .locator("ul[data-shelf] a")
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute("aria-label") ?? ""),
        );
      expect(names.length).toBeGreaterThan(1);
      // No bookends outside the section sort.
      expect(await page.locator("ul[data-shelf] > li:not([id])").count()).toBe(
        0,
      );

      const links = page.locator("ul[data-shelf] a");
      await links.nth(0).focus();
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(() =>
          links.nth(1).evaluate((link) => link === document.activeElement),
        )
        .toBe(true);
      await page.keyboard.press("ArrowLeft");
      await expect
        .poll(() =>
          links.nth(0).evaluate((link) => link === document.activeElement),
        )
        .toBe(true);

      // Walk far enough that the next book starts off screen; it must be
      // shown before it takes focus.
      for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight");
      const focused = links.nth(12);
      await expect
        .poll(() => focused.evaluate((link) => link === document.activeElement))
        .toBe(true);
      expect(
        await focused.evaluate(
          (link) => getComputedStyle(link.closest("li")!).visibility,
        ),
      ).toBe("visible");
    } finally {
      await page.close();
    }
  });

  it("steps through the covers grid in the order it shows", async () => {
    const page = await open(1280, "light", 100);
    try {
      await page.getByRole("button", { name: "Covers" }).click();
      await expect.poll(() => page.locator("ul[data-shelf]").count()).toBe(0);
      const slugs = await page
        .locator("li[id^='book-']")
        .evaluateAll((items) => items.map((item) => item.id.slice(5)));
      expect(slugs.length).toBeGreaterThan(4);
      await page.locator(`li#book-${slugs[2]} a`).click();
      await page.waitForSelector("dialog[open]");
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toBe(`#book-${slugs[2]}`);
      await page.getByRole("button", { name: "Next" }).click();
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toBe(`#book-${slugs[3]}`);
      await page.getByRole("button", { name: "Previous" }).click();
      await page.getByRole("button", { name: "Previous" }).click();
      await expect
        .poll(() => page.evaluate(() => location.hash))
        .toBe(`#book-${slugs[1]}`);
    } finally {
      await page.close();
    }
  });

  it("lists every book and links to it without JavaScript", async () => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    try {
      await page.goto(`${origin}/library/`, { waitUntil: "networkidle" });
      const links = page.locator("ul[data-shelf] li[id^='book-'] a[href]");
      const total = Number(
        /^(\d+) books/.exec(
          (await page.locator('p[aria-live="polite"]').first().textContent()) ??
            "",
        )?.[1],
      );
      expect(total).toBeGreaterThan(0);
      expect(await links.count()).toBe(total);
      const href = (await links.nth(1).getAttribute("href")) ?? "";
      expect(href).toMatch(/^#book-[a-z0-9-]+$/);
      await links.nth(1).click();
      expect(new URL(page.url()).hash).toBe(href);
      expect(await page.locator("dialog[open]").count()).toBe(0);
      expect(await page.locator(href).count()).toBe(1);
    } finally {
      await context.close();
    }
  });

  it("has no axe violations with the shelf showing and a book open", async () => {
    const failures: string[] = [];
    for (const width of [390, 1280]) {
      for (const colorScheme of ["light", "dark"] as const) {
        const page = await open(width, colorScheme, 100);
        try {
          await page.getByRole("button", { name: "Shelf" }).click();
          await page.locator("ul[data-shelf] a").nth(3).click();
          await page.waitForSelector("dialog[open]");
          await page.addScriptTag({ content: axe.source });
          for (const target of ["main", "dialog[open]"]) {
            const { violations } = await page.evaluate(
              (selector) =>
                (window as unknown as { axe: typeof axe }).axe.run(selector, {
                  runOnly: [
                    "wcag2a",
                    "wcag2aa",
                    "wcag21a",
                    "wcag21aa",
                    "wcag22aa",
                  ],
                }),
              target,
            );
            for (const violation of violations) {
              for (const node of violation.nodes) {
                failures.push(
                  `${width} ${colorScheme} ${target} ${violation.id}: ${node.target.join(" ")}`,
                );
              }
            }
          }
        } finally {
          await page.close();
        }
      }
    }
    expect(failures).toEqual([]);
  }, 120_000);
});
