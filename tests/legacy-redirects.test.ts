import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { selectedWorkSlugs } from "@/content/site";
import { withBasePath } from "@/lib/base-path";

const root = path.resolve(__dirname, "..");
const built = existsSync(path.join(root, "out/index.html"));

if (!built) {
  throw new Error("legacy-redirects test needs a production build in out/");
}

function readOut(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

// rule:legacy-redirects
describe("exported /work/ and /writing/ pages", () => {
  it("writes /work/ as the list of case studies, not a redirect", () => {
    const html = readOut("out/work/index.html");
    expect(html).not.toMatch(/http-equiv=["']refresh["']/i);
    expect(html).not.toMatch(/noindex/i);
    for (const slug of selectedWorkSlugs()) {
      expect(html).toContain(`href="${withBasePath(`/work/${slug}/`)}"`);
    }
  });

  it("writes /writing/ as the essay archive, not a redirect", () => {
    const html = readOut("out/writing/index.html");
    expect(html).not.toMatch(/http-equiv=["']refresh["']/i);
    expect(html).toMatch(/<h1\b[^>]*>Worth Mulling<\/h1>/);
  });

  it("keeps case-study pages and lists /writing/ only when it has essays", () => {
    for (const slug of selectedWorkSlugs()) {
      expect(existsSync(path.join(root, `out/work/${slug}/index.html`))).toBe(
        true,
      );
    }

    const sitemap = readOut("out/sitemap.xml");
    const archive = readOut("out/writing/index.html");
    const hasEssays = !/noindex/i.test(archive);
    expect(sitemap.includes("/writing/")).toBe(hasEssays);
    expect(sitemap).toMatch(/https:\/\/jarrodtran\.com\/work\/<\/loc>/);
    expect(sitemap).toContain("/work/tesla-energy-ai-product/");
  });
});
