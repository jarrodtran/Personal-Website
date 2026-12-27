import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { selectedWorkSlugs, site, siteUrl } from "@/content/site";
import { builtEssaySlugs } from "./built-essays";
import { startOutServer } from "./browser-layout";

const root = path.resolve(__dirname, "..");

function readSiteFile(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

function pageTitle(html: string): string {
  const match = html.match(/<title[^>]*>(.*?)<\/title>/i);
  expect(match, "expected a <title> tag").not.toBeNull();
  return match![1]
    .replace(/&amp;/g, "&")
    .replace(/&middot;/g, "·")
    .replace(/&#183;/g, "·")
    .trim();
}

describe("route tab titles", () => {
  // rule:404-title-absolute
  it("gives the 404 its own absolute title instead of the home documentTitle", () => {
    const source = readSiteFile("app/not-found.tsx");
    expect(source).toMatch(/title:\s*\{/);
    expect(source).toContain("absolute:");
    expect(source).toContain("Page not found");
    expect(source).toContain("site.positioning.name");
    expect(source).not.toContain("documentTitle");
  });

  it("writes distinct titles into the static export", () => {
    if (!existsSync(path.join(root, "out/index.html"))) {
      throw new Error("page-titles test needs a production build in out/");
    }

    const home = pageTitle(readSiteFile("out/index.html"));
    const notFound = pageTitle(readSiteFile("out/404.html"));
    const notFoundRoute = pageTitle(readSiteFile("out/_not-found/index.html"));

    expect(home).toBe(site.positioning.documentTitle);
    expect(notFound).toBe(`Page not found · ${site.positioning.name}`);
    expect(notFoundRoute).toBe(notFound);
    expect(notFound).not.toBe(home);
    expect(notFound).not.toContain(
      `${site.positioning.name} · ${site.positioning.name}`,
    );
  });
  it("lists LinkedIn, Substack, and X on Person sameAs", () => {
    const html = readSiteFile("out/index.html");
    const person = [
      ...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),
    ]
      .map(([, payload]) => JSON.parse(payload))
      .find((data) => data["@type"] === "Person");
    expect(person?.sameAs).toEqual([
      site.contact.linkedin,
      site.substack.url,
      site.contact.x,
    ]);
  });

  it("names the site and its owner on the homepage only", () => {
    const graph = (file: string) =>
      [
        ...readSiteFile(file).matchAll(
          /<script type="application\/ld\+json">(.*?)<\/script>/g,
        ),
      ]
        .map(([, payload]) => JSON.parse(payload))
        .find((data) => data["@graph"])?.["@graph"];
    expect(graph("out/index.html")).toMatchObject([
      { "@type": "WebSite", name: site.positioning.name, url: `${siteUrl}/` },
      { "@type": "ProfilePage", mainEntity: { "@id": `${siteUrl}/#person` } },
    ]);
    expect(graph("out/resume/index.html")).toBeUndefined();
  });

  it("keeps the proof of ownership Google Search Console checks", () => {
    expect(readSiteFile("out/index.html")).toContain(
      '<meta name="google-site-verification" content="hInIgIWtxJrM1BSz4cFsLwkaBo3WhOlHligHXUxS_d4"/>',
    );
    const file = "googleea6ebfa1fd36c5e7.html";
    expect(readSiteFile(`out/${file}`)).toBe(
      `google-site-verification: ${file}`,
    );
  });

  it("does not publish the GitHub profile on any built page", () => {
    const pages = readdirSync(path.join(root, "out"), {
      recursive: true,
      encoding: "utf8",
    }).filter((file) => file.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      expect(
        readSiteFile(`out/${page}`),
        `${page} mentions the GitHub profile`,
      ).not.toContain("github.com/jarrodtran");
    }
  });

  it("publishes only self-canonicals and excludes fallback routes from indexing", () => {
    const routes = [
      "/",
      "/work/",
      ...selectedWorkSlugs().map((slug) => `/work/${slug}/`),
    ];
    for (const route of routes) {
      const html = readSiteFile(`out${route}index.html`);
      const url = `${siteUrl}${route}`;
      expect(html.match(/<link rel="canonical"[^>]*>/g)).toEqual([
        `<link rel="canonical" href="${url}"/>`,
      ]);
      expect(html).toContain(`<meta property="og:url" content="${url}"/>`);
      if (route !== "/") {
        expect(html).toContain('<meta property="og:locale" content="en_US"/>');
        expect(html).toContain(
          '<meta property="og:site_name" content="Jarrod Tran"/>',
        );
        if (route === "/work/") continue;
        const breadcrumbs = [
          ...html.matchAll(
            /<script type="application\/ld\+json">(.*?)<\/script>/g,
          ),
        ]
          .map(([, payload]) => JSON.parse(payload))
          .filter((data) => data["@type"] === "BreadcrumbList");
        expect(breadcrumbs).toHaveLength(1);
        expect(breadcrumbs[0].itemListElement[0].item).toBe(`${siteUrl}/work/`);
      }
    }

    const resumeHtml = readSiteFile("out/resume/index.html");
    expect(pageTitle(resumeHtml)).toBe(`Résumé · ${site.positioning.name}`);
    expect(resumeHtml.match(/<link rel="canonical"[^>]*>/g)).toEqual([
      `<link rel="canonical" href="${siteUrl}/resume/"/>`,
    ]);

    const libraryHtml = readSiteFile("out/library/index.html");
    expect(pageTitle(libraryHtml)).toBe(`Library · ${site.positioning.name}`);
    expect(libraryHtml.match(/<link rel="canonical"[^>]*>/g)).toEqual([
      `<link rel="canonical" href="${siteUrl}/library/"/>`,
    ]);

    // /writing/ stays noindex until the feed lists an essay, then it is a
    // self-canonical page in the sitemap.
    const writingHtml = readSiteFile("out/writing/index.html");
    const writingListed = !writingHtml.includes('content="noindex');
    if (writingListed) {
      expect(writingHtml.match(/<link rel="canonical"[^>]*>/g)).toEqual([
        `<link rel="canonical" href="${siteUrl}/writing/"/>`,
      ]);
    }

    for (const [file, robots] of [
      ["404.html", "noindex"],
      ["_not-found/index.html", "noindex"],
      ...(writingListed ? [] : [["writing/index.html", "noindex, follow"]]),
    ]) {
      const html = readSiteFile(`out/${file}`);
      expect(html).not.toMatch(/rel="canonical"|property="og:url"/);
      expect(html.match(/<meta name="robots"[^>]*>/g)).toEqual([
        `<meta name="robots" content="${robots}"/>`,
      ]);
    }

    const essays = builtEssaySlugs(root).map(
      (slug) => `${siteUrl}/writing/${slug}/`,
    );
    const sitemap = readSiteFile("out/sitemap.xml");
    const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      ([, url]) => url,
    );
    // Essays are listed newest first, which the folder order cannot say.
    expect(listed.filter((url) => essays.includes(url)).sort()).toEqual(
      essays.sort(),
    );
    expect(listed.filter((url) => !essays.includes(url))).toEqual([
      `${siteUrl}/`,
      ...(writingListed ? [`${siteUrl}/writing/`] : []),
      `${siteUrl}/answers/`,
      ...routes.slice(1).map((route) => `${siteUrl}${route}`),
      `${siteUrl}/resume/`,
      `${siteUrl}/library/`,
      `${siteUrl}${site.contact.resumeHref}`,
    ]);
    // Only an essay has a date worth giving.
    expect(sitemap.match(/<lastmod>/g)?.length ?? 0).toBeLessThanOrEqual(
      essays.length,
    );
    expect(sitemap).not.toMatch(/<changefreq>|<priority>/);
  });
});

/**
 * A page with nothing to show still has to say where to go next: the essay
 * archive before the first essay, and the 404 page. Each check looks at what
 * a visitor sees in a browser, not only at the markup.
 */
describe("empty states give a next step", () => {
  let browser: Browser;
  let origin = "";
  let close = async () => {};

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
    browser = await chromium.launch();
  });

  afterAll(async () => {
    await browser?.close();
    await close();
  });

  async function open(path: string, width = 1280): Promise<Page> {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
    return page;
  }

  for (const width of [390, 1280]) {
    it(`/writing/ with no essays says one is coming and offers a working subscribe form at ${width}px`, async () => {
      const page = await open("/writing/", width);
      try {
        const main = page.locator("main");
        const essays = main.locator("ol a[href]");
        if ((await essays.count()) > 0) {
          // Once essays are listed, they are the next step.
          await expect(essays.first().isVisible()).resolves.toBe(true);
          return;
        }

        await expect(
          main.getByText(site.writing.empty, { exact: true }).isVisible(),
        ).resolves.toBe(true);

        const form = main.locator("[data-testid=subscribe] form");
        await expect(form.count()).resolves.toBe(1);
        const email = form.locator('input[type="email"][name="email"]');
        const submit = form.locator('button[type="submit"]');
        await expect(email.isVisible()).resolves.toBe(true);
        await expect(submit.isVisible()).resolves.toBe(true);
        await expect(email.isEditable()).resolves.toBe(true);
        await expect(submit.isEnabled()).resolves.toBe(true);

        // It posts to the publication's own subscribe page.
        const action = await form.evaluate((el: HTMLFormElement) => el.action);
        expect(new URL(action).origin).toBe(new URL(site.substack.url).origin);
        expect(new URL(action).pathname).toMatch(/subscribe/);
      } finally {
        await page.close();
      }
    });

    it(`404 shows a visible Go home link to the home page at ${width}px`, async () => {
      // The host serves this file for any unknown path.
      const page = await open("/404.html", width);
      try {
        const home = page
          .locator("main")
          .getByRole("link", { name: "Go home" });
        await expect(home.count()).resolves.toBe(1);
        await expect(home.isVisible()).resolves.toBe(true);
        const href = await home.evaluate((el: HTMLAnchorElement) => el.href);
        // `origin` already carries BASE_PATH when the build is prefixed.
        expect(href).toBe(`${origin}/`);
        const box = await home.boundingBox();
        expect(box && box.y + box.height).toBeLessThanOrEqual(900);
      } finally {
        await page.close();
      }
    });
  }
});
