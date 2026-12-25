import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { site } from "@/content/site";

const types: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const basePath = (process.env.BASE_PATH ?? "").replace(/\/$/, "");

function withoutBasePath(pathname: string): string {
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) {
    return pathname.slice(basePath.length);
  }
  return pathname;
}

/**
 * Height of the home page when the chat design was built, at 100% and 200%
 * text, with no essays yet. The page may grow by HEIGHT_ROOM before someone has
 * to decide it is worth the scroll. The Writing section comes and goes with the
 * live feed, so it is measured without it. rule:home-height
 */
const HOME_HEIGHT_100 = {
  320: 3884,
  390: 3752,
  640: 3336,
  768: 3593,
  1280: 2995,
};
const HOME_HEIGHT_200 = {
  320: 8495,
  390: 7284,
  640: 5362,
  768: 5542,
  1280: 4898,
};
const HEIGHT_ROOM = 1.1;

const VIEWPORT_HEIGHT = {
  320: 844,
  390: 844,
  640: 800,
  768: 800,
  1280: 800,
} as const;

if (!existsSync(join(process.cwd(), "out/index.html"))) {
  throw new Error("home writing-first test needs a production build in out/");
}

describe("home page layout", () => {
  let origin = "";
  let close = async () => {};

  beforeAll(async () => {
    const server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url ?? "/", "http://localhost");
      const stripped = withoutBasePath(pathname);
      const path = stripped.endsWith("/") ? `${stripped}index.html` : stripped;
      const file = join("out", normalize(decodeURIComponent(path)));
      try {
        const body = await readFile(file);
        response.writeHead(200, {
          "content-type": types[extname(file)] ?? "",
        });
        response.end(body);
      } catch {
        response.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("test server did not bind");
    }
    origin = `http://127.0.0.1:${address.port}${basePath}`;
    close = () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
  });

  afterAll(async () => {
    await close();
  });

  async function openHome(
    width: number,
    height: number,
    textPercent: 100 | 200 = 100,
  ) {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width, height },
    });
    await page.goto(`${origin}/`, { waitUntil: "load" });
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

  async function readHome(width: number, height: number, text: 100 | 200) {
    const { browser, page } = await openHome(width, height, text);
    const home = await page.evaluate(() => {
      const left = (selector: string) =>
        Math.round(
          document.querySelector(selector)?.getBoundingClientRect().left ?? -1,
        );
      const layout = {
        h1: document.querySelector("#top h1")?.textContent,
        brandLeft: left("header a"),
        lefts: ["#top h1", "#h-short", "#h-path", "#h-every"].map(left),
        headings: [...document.querySelectorAll("main h2")].map(
          (heading) => heading.textContent,
        ),
        sideways:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      };
      document.getElementById("writing")?.remove();
      const height = document.getElementById("content")?.scrollHeight ?? -1;
      return { ...layout, height };
    });
    await browser.close();
    return home;
  }

  it("asks first, then shows the numbers, the career and every question", async () => {
    const { headline, invitation } = site.positioning;
    const { facts, career, questions } = site.sections;
    const home = await readHome(1280, 800, 100);
    expect(home.h1).toBe(`${headline} ${invitation}`);
    expect(
      home.headings.filter((title) => title !== site.writing.latestTitle),
    ).toEqual([facts.title, career.title, questions.title]);
  });

  it("starts every section at the brand's left edge", async () => {
    for (const width of [390, 768, 1280] as const) {
      const home = await readHome(width, VIEWPORT_HEIGHT[width], 100);
      for (const left of home.lefts) {
        expect(left, `${width}px`).toBe(home.brandLeft);
      }
    }
  });

  it("does not scroll sideways at 320 with 200% text", async () => {
    expect((await readHome(320, 844, 200)).sideways).toBe(0);
  });

  it("keeps the home page, apart from its essays, about as short as it was designed", async () => {
    for (const [text, heights] of [
      [100, HOME_HEIGHT_100],
      [200, HOME_HEIGHT_200],
    ] as const) {
      for (const [width, designed] of Object.entries(heights)) {
        const { height } = await readHome(
          Number(width),
          Number(width) < 640 ? 844 : 800,
          text,
        );
        expect(height, `${width}px at ${text}%`).toBeLessThanOrEqual(
          designed * HEIGHT_ROOM,
        );
      }
    }
  }, 120_000);

  it("starts every page's first heading at the nav brand's left edge at 1280", async () => {
    const browser = await chromium.launch();
    try {
      for (const path of [
        "/",
        "/work/tesla-energy-ai-product/",
        "/resume/",
        "/writing/",
        "/library/",
        "/work/",
      ]) {
        const page = await browser.newPage({
          viewport: { width: 1280, height: 800 },
        });
        await page.goto(`${origin}${path}`, { waitUntil: "load" });
        const edges = await page.evaluate(() => {
          const left = (el: Element | null) =>
            el ? el.getBoundingClientRect().left : Number.NaN;
          return {
            brand: left(document.querySelector("header a")),
            heading: left(document.querySelector("main h1")),
          };
        });
        expect(edges.heading, `${path} h1 left edge`).toBeCloseTo(
          edges.brand,
          0,
        );
        await page.close();
      }
    } finally {
      await browser.close();
    }
  });
});
