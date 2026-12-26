import { chromium } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { site } from "@/content/site";
import { chooseTheme, requireOutBuild, startOutServer } from "./browser-layout";

requireOutBuild("hero layout test needs a production build in out/");

const VIEWPORTS = [
  [320, 844],
  [390, 844],
  [1280, 800],
] as const;

const HEIGHT_VIEWPORTS = [
  [320, 844],
  [390, 844],
  [640, 800],
  [700, 800],
  [768, 800],
  [900, 800],
  [1024, 800],
  [1280, 800],
] as const;

const ROUTES = [
  "/",
  "/404.html",
  "/work/",
  "/writing/",
  ...site.selectedWork.map((item) => `/work/${item.slug}/`),
];

describe("hero headline layout", () => {
  let origin = "";
  let close = async () => {};

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
  });

  afterAll(async () => {
    await close();
  });

  async function openPage(
    path: string,
    width: number,
    height: number,
    textPercent: 100 | 200,
    colorScheme: "light" | "dark",
  ) {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width, height },
      colorScheme,
    });
    await chooseTheme(page, colorScheme);
    await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
    if (colorScheme === "dark") {
      await page.waitForFunction(() =>
        document.documentElement.classList.contains("dark"),
      );
    }
    if (textPercent === 200) {
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "32px";
      });
    }
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const done = () => requestAnimationFrame(() => resolve());
          if (document.fonts.status === "loaded") {
            done();
            return;
          }
          document.fonts.ready.then(done).catch(done);
        }),
    );
    await page.waitForTimeout(300);
    return { browser, page };
  }

  function readHome() {
    const top = document.getElementById("top");
    const h1 = document.querySelector("#top h1");
    const paragraph =
      document.querySelector("#writing p") ??
      document.querySelector("main p") ??
      document.body;
    const nodes: Text[] = [];
    if (h1) {
      const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        nodes.push(node as Text);
        node = walker.nextNode();
      }
    }
    const content = nodes.map((node) => node.data).join("");
    const full = document.createRange();
    if (h1) full.selectNodeContents(h1);
    const lineRects = h1 ? [...full.getClientRects()] : [];
    const lines: string[][] = lineRects.map(() => []);
    const re = /\S+/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(content))) {
      let seen = 0;
      const wordRange = document.createRange();
      let started = false;
      for (const node of nodes) {
        const len = node.data.length;
        if (!started && match.index < seen + len) {
          wordRange.setStart(node, match.index - seen);
          started = true;
        }
        if (started && match.index + match[0].length <= seen + len) {
          wordRange.setEnd(node, match.index + match[0].length - seen);
          break;
        }
        seen += len;
      }
      const wordRect = wordRange.getBoundingClientRect();
      const midY = wordRect.top + wordRect.height / 2;
      let index = lineRects.findIndex(
        (line) => midY >= line.top - 0.5 && midY <= line.bottom + 0.5,
      );
      if (index < 0) {
        let best = Infinity;
        lineRects.forEach((line, lineIndex) => {
          const distance = Math.abs(midY - (line.top + line.height / 2));
          if (distance < best) {
            best = distance;
            index = lineIndex;
          }
        });
      }
      if (index >= 0) lines[index].push(match[0]);
    }
    const filled = lines.filter((line) => line.length > 0);
    return {
      topHeight: top?.getBoundingClientRect().height ?? -1,
      h1Font: h1 ? parseFloat(getComputedStyle(h1).fontSize) : -1,
      bodyFont: parseFloat(getComputedStyle(paragraph).fontSize),
      lines: filled,
      singles: filled
        .map((line, index) => ({ index, line }))
        .filter((row) => row.line.length === 1),
    };
  }

  it("has exactly one h1 on every route, and the home h1 is the greeting", async () => {
    for (const path of ROUTES) {
      const { browser, page } = await openPage(path, 390, 844, 100, "light");
      const headings = await page.evaluate(() =>
        [...document.querySelectorAll("h1")].map((el) =>
          (el.textContent ?? "").trim(),
        ),
      );
      await browser.close();
      expect(headings, `${path} h1 count`).toHaveLength(1);
      if (path === "/") {
        expect(headings[0], "home h1").toBe(
          `${site.positioning.headline} ${site.positioning.invitation}`,
        );
      }
    }
  }, 120_000);

  it("does not wrap the home h1 onto a one-word line", async () => {
    for (const [width, height] of VIEWPORTS) {
      for (const textPercent of [100, 200] as const) {
        for (const colorScheme of ["light", "dark"] as const) {
          const { browser, page } = await openPage(
            "/",
            width,
            height,
            textPercent,
            colorScheme,
          );
          const layout = await page.evaluate(readHome);
          process.stdout.write(
            `#top height ${width} ${textPercent}% ${colorScheme}: ${layout.topHeight}\n`,
          );
          await browser.close();
          // At 200% text a phone fits about one word of the greeting per line.
          if ((width === 320 || width === 390) && textPercent === 200) {
            continue;
          }
          expect(
            layout.singles,
            `${width} ${textPercent}% ${colorScheme} one-word h1 lines`,
          ).toEqual([]);
        }
      }
    }
  }, 180_000);

  it("keeps case-study titles inside their column on phones", async () => {
    for (const { slug } of site.selectedWork) {
      for (const textPercent of [100, 200] as const) {
        const { browser, page } = await openPage(
          `/work/${slug}/`,
          320,
          844,
          textPercent,
          "light",
        );
        const title = await page.evaluate(() => {
          const h1 = document.querySelector("h1")!;
          return { needs: h1.scrollWidth, has: h1.clientWidth };
        });
        await browser.close();
        expect(
          title.needs,
          `${slug} title at 320, ${textPercent}% text`,
        ).toBeLessThanOrEqual(title.has);
      }
    }
  }, 120_000);

  it("keeps the home h1 at least as large as body text", async () => {
    for (const [width, height] of HEIGHT_VIEWPORTS) {
      for (const textPercent of [100, 200] as const) {
        const { browser, page } = await openPage(
          "/",
          width,
          height,
          textPercent,
          "light",
        );
        const layout = await page.evaluate(readHome);
        process.stdout.write(
          `${width} ${textPercent}%: h1=${layout.h1Font} body=${layout.bodyFont} top=${layout.topHeight} one-word=${JSON.stringify(layout.singles.map((row) => row.line[0]))}\n`,
        );
        await browser.close();
        expect(
          layout.h1Font,
          `${width} ${textPercent}% h1 vs body`,
        ).toBeGreaterThanOrEqual(layout.bodyFont);
      }
    }
  }, 180_000);

  it("shows the greeting and the question box on the first phone screen", async () => {
    const { browser, page } = await openPage("/", 390, 844, 100, "dark");
    const ask = await page.evaluate(() => {
      const { right, bottom } = document
        .getElementById("go")!
        .getBoundingClientRect();
      return { right, bottom };
    });
    await browser.close();
    expect(ask.right).toBeLessThanOrEqual(390);
    expect(ask.bottom).toBeLessThanOrEqual(844);
  });
});
