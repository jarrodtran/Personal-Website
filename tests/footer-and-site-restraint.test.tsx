import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "@/components/footer";
import { site } from "@/content/site";

describe("footer and site content restraint", () => {
  it("renders Footer with copyright and the résumé link from site.positioning without hardcoded employer taglines", () => {
    const html = renderToStaticMarkup(<Footer />);
    expect(html).toContain(site.positioning.name);
    expect(html).toContain(`href="${site.contact.resumePage}"`);
    expect(html).not.toContain("Tesla");
    expect(html).not.toContain("Apple");
    expect(html).not.toContain("Waymo");
  });

  it("links Email, Substack, X, LinkedIn, Résumé, and Library, and keeps GitHub off the public footer", () => {
    const html = renderToStaticMarkup(<Footer />);
    expect(html).toContain(`href="mailto:${site.contact.email}"`);
    expect(html).toContain(`href="${site.substack.url}"`);
    expect(html).toContain(`href="${site.contact.x}"`);
    expect(html).toContain(`href="${site.contact.linkedin}"`);
    expect(html).toContain(`href="${site.contact.resumePage}"`);
    expect(html).toContain('href="/library/"');
    expect(html).toContain("Substack");
    expect(html).toMatch(/>X<\/a>/);
    expect(html).not.toContain("github.com/jarrodtran");
  });

  it("records the public X profile on site.contact.x", () => {
    expect(site.contact.x).toBe("https://x.com/ItsJarrodTran");
  });

  it("lists LinkedIn, Substack, and X in Person JSON-LD sameAs, not GitHub", () => {
    const source = readFileSync(
      path.resolve(__dirname, "../app/layout.tsx"),
      "utf8",
    );
    expect(source).toMatch(
      /sameAs:\s*\[\s*site\.contact\.linkedin,\s*site\.substack\.url,\s*site\.contact\.x\s*\]/,
    );
    expect(source).not.toContain("site.contact.github");
  });

  it("drops unused talks, currentCompany, and phone fields from site content", () => {
    expect(site).not.toHaveProperty("talks");
    expect(site.positioning).not.toHaveProperty("currentCompany");
    expect(site.contact).not.toHaveProperty("phone");

    const source = readFileSync(
      path.resolve(__dirname, "../content/site.ts"),
      "utf8",
    );
    expect(source).not.toContain("currentCompany");
    expect(source).not.toContain("talks:");
    expect(source).not.toContain("phone:");
  });
});
