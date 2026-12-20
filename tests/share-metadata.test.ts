import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { siteUrl } from "@/content/site";

/**
 * Every page in the sitemap is a page someone may share or find in search,
 * so each one needs its own title, description and canonical, and a card
 * image that exists in the export. A large-image card with no image renders
 * as a blank box in Slack, LinkedIn and iMessage.
 */
const out = path.join(process.cwd(), "out");

function meta(html: string, attr: "name" | "property", key: string) {
  const tag = html.match(
    new RegExp(`<meta ${attr}="${key.replace(":", "\\:")}" content="([^"]*)"`),
  );
  return tag?.[1];
}

function pagesInSitemap(): string[] {
  const xml = readFileSync(path.join(out, "sitemap.xml"), "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(([, loc]) => loc)
    .filter((loc) => loc.endsWith("/"));
}

describe("share metadata", () => {
  it("needs a production build", () => {
    expect(
      existsSync(path.join(out, "sitemap.xml")),
      "run pnpm build first",
    ).toBe(true);
  });

  it("gives every sitemap page a title, description, canonical and card image", () => {
    const pages = pagesInSitemap();
    expect(pages.length).toBeGreaterThan(3);
    const failures: string[] = [];
    for (const url of pages) {
      const route = url.slice(siteUrl.length);
      const html = readFileSync(path.join(out, route, "index.html"), "utf8");
      const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
      const checks: [string, boolean][] = [
        ["title", Boolean(title)],
        ["description", Boolean(meta(html, "name", "description"))],
        ["canonical is its own URL", canonical === url],
        ["og:title", Boolean(meta(html, "property", "og:title"))],
        ["og:url is its own URL", meta(html, "property", "og:url") === url],
        ["og:image:alt", Boolean(meta(html, "property", "og:image:alt"))],
      ];
      for (const key of ["og:image", "twitter:image"] as const) {
        const attr = key.startsWith("og:") ? "property" : "name";
        const image = meta(html, attr, key);
        const file = image
          ? path.join(out, new URL(image).pathname)
          : undefined;
        checks.push([
          `${key} exists in out/`,
          Boolean(file && existsSync(file)),
        ]);
      }
      for (const [check, ok] of checks) {
        if (!ok) failures.push(`${route}: ${check}`);
      }
    }
    expect(failures).toEqual([]);
  });
});
