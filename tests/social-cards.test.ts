import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { site, siteUrl } from "@/content/site";

const root = path.resolve(__dirname, "..");
const out = path.join(root, "out");

function decode(value: string): string {
  return value
    .replace(/&middot;/gi, "·")
    .replace(/&amp;/gi, "&")
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, digits: string) =>
      String.fromCodePoint(Number(digits)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    );
}

function meta(html: string, key: string): string | undefined {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = tag.match(/\b(?:name|property)\s*=\s*"([^"]+)"/i)?.[1];
    const content = tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1];
    if (name === key && content !== undefined) return decode(content);
  }
}

function htmlFor(url: string): string {
  const route = new URL(url).pathname.replace(/^\//, "");
  return readFileSync(path.join(out, route, "index.html"), "utf8");
}

function indexablePages(): string[] {
  const xml = readFileSync(path.join(out, "sitemap.xml"), "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(([, loc]) => loc)
    .filter((loc) => loc.startsWith(siteUrl) && loc.endsWith("/"));
}

describe("social card metadata", () => {
  it("needs a production build", () => {
    if (!existsSync(path.join(out, "index.html"))) {
      throw new Error("social-cards test needs a production build in out/");
    }
  });

  it("emits page-specific og and twitter tags on every indexable page", () => {
    const pages = indexablePages();
    expect(pages).toContain(`${siteUrl}/`);
    expect(pages).toContain(`${siteUrl}/library/`);
    expect(pages).toContain(`${siteUrl}/resume/`);

    const homeHtml = htmlFor(`${siteUrl}/`);
    const homeTwitterTitle = meta(homeHtml, "twitter:title");
    const homeTwitterDescription = meta(homeHtml, "twitter:description");
    expect(homeTwitterTitle).toBe(site.positioning.documentTitle);
    expect(homeTwitterDescription).toBe(site.positioning.valueProp);

    const failures: string[] = [];
    for (const url of pages) {
      const html = htmlFor(url);
      const route = url.slice(siteUrl.length);
      const ogTitle = meta(html, "og:title");
      const ogDescription = meta(html, "og:description");
      const twitterTitle = meta(html, "twitter:title");
      const twitterDescription = meta(html, "twitter:description");
      const ogImage = meta(html, "og:image");
      const twitterImage = meta(html, "twitter:image");
      const twitterCard = meta(html, "twitter:card");

      const checks: [string, boolean][] = [
        ["og:image", Boolean(ogImage)],
        ["twitter:image", Boolean(twitterImage)],
        ["twitter:card", twitterCard === "summary_large_image"],
        ["twitter:title", Boolean(twitterTitle)],
        ["twitter:description", Boolean(twitterDescription)],
        ["twitter:title matches og:title", twitterTitle === ogTitle],
        [
          "twitter:description matches og:description",
          twitterDescription === ogDescription,
        ],
      ];

      if (route !== "/") {
        checks.push([
          "twitter:title is not the homepage title",
          twitterTitle !== homeTwitterTitle,
        ]);
        checks.push([
          "twitter:description is not the homepage description",
          twitterDescription !== homeTwitterDescription,
        ]);
      }

      for (const [check, ok] of checks) {
        if (!ok) failures.push(`${route}: ${check}`);
      }
    }

    expect(failures).toEqual([]);
  });

  it("gives case-study share images descriptive alt text", () => {
    const pages = indexablePages().filter((url) => url.includes("/work/"));
    expect(pages.length).toBeGreaterThan(0);

    for (const url of pages) {
      const alt = meta(htmlFor(url), "og:image:alt");
      expect(alt, `${url} og:image:alt`).toBeTruthy();
      expect(alt).not.toBe("Case study");
      expect(alt).toContain(site.positioning.name);
    }
  });
});
