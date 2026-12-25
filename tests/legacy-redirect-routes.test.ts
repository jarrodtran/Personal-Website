import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");

function readSiteFile(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

// rule:legacy-redirects
describe("the /work/ list, the /writing/ archive and old home anchors", () => {
  it("lists /work/ in the sitemap, and /writing/ only once it has essays", () => {
    const source = readSiteFile("app/sitemap.ts");
    expect(source).toMatch(/\$\{siteUrl\}\/work\/`/);
    expect(source).toContain("/work/${slug}/");
    expect(source).toMatch(
      /posts\.length > 0 \? \[\{ url: `\$\{siteUrl\}\/writing\/` \}\] : \[\]/,
    );
  });

  it("keeps case-study pages under /work/[slug]", () => {
    expect(existsSync(path.join(root, "app/work/[slug]/page.tsx"))).toBe(true);
  });

  it("sends every section link the old home page had to a real page", () => {
    const source = readSiteFile("components/old-anchors.tsx");
    for (const [anchor, target] of [
      ["#work", "/work/"],
      ["#writing", "/writing/"],
      ["#library", "/library/"],
      ["#approach", "/#q-principles"],
    ]) {
      expect(source).toContain(`"${anchor}": "${target}"`);
    }
    // #about and #contact still exist, so they need no redirect.
    expect(readSiteFile("components/sections/career.tsx")).toContain(
      'id="about"',
    );
    expect(readSiteFile("components/footer.tsx")).toContain('id="contact"');
  });
});
