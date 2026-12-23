import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { site } from "@/content/site";
import {
  BANNED_FRAMING_TOKENS,
  findBannedFraming,
  findRepeatedPhrases,
  getVisitorFacingCopy,
  getVisitorFacingStrings,
  stripOfficialTitles,
} from "@/content/visitor-copy";
import { isFeedEssayFile } from "./banned-copy";

const root = path.resolve(__dirname, "..");

function readSiteFile(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("visitor-facing copy contract", () => {
  const copy = getVisitorFacingCopy();

  it("imports the shipped content module, not a duplicate fixture", () => {
    expect(copy).toContain(site.positioning.headline);
    expect(copy).toContain(site.positioning.valueProp);
    expect(copy).toContain(site.contact.intro);
    expect(copy).toContain(site.about.bio[0]);
    expect(copy).toContain("1,000+");
    expect(copy).toContain("$1.6M");
    expect(copy.includes("$156M") || copy.includes("$260M")).toBe(true);
    expect(site.experience[0].roles[0].title.toLowerCase()).toContain(
      "ai enablement",
    );
  });

  it("uses one writing-led introduction and contact invitation", () => {
    expect(copy).toContain(site.positioning.intro);
    expect(site.positioning.documentTitle).toBe("Jarrod Tran · Worth Mulling");
    expect(site.positioning.lede).toContain(site.substack.name);
    expect(site.contact.intro).toContain("email is the best way to reach me");
  });

  // rule:one-public-narrative
  it("does not repeat a five-word phrase across strings unless it carries a figure", () => {
    // Shared closers the humanize pack keeps on purpose (headline/bio; Tesla hours line).
    const allowed = new Set([
      "stay until the numbers move",
      "and stay until the numbers",
      "hours reclaimed per week and",
    ]);
    expect(
      findRepeatedPhrases(
        getVisitorFacingStrings().map(stripOfficialTitles),
      ).filter((phrase) => !allowed.has(phrase)),
    ).toEqual([]);
  });

  // rule:no-factory-framing
  it("does not use factory, manufacturing, or heavy operational framing", () => {
    expect(BANNED_FRAMING_TOKENS).toEqual(
      expect.arrayContaining(["unit cost", "cost per unit"]),
    );
    expect(findBannedFraming(stripOfficialTitles(copy))).toEqual([]);

    const outcomes = site.selectedWork.map((item) => item.outcome).join("\n");
    expect(findBannedFraming(outcomes)).toEqual([]);
  });

  it("uses sentence case after the company name in every case-study title", () => {
    expect(site.selectedWork.map((item) => item.title)).toEqual([
      "Tesla Energy: From AI pilots to daily use",
      "Tesla Energy: Choosing what to fund",
      "Apple: Launching iPhone in India",
      "Waymo: One plan, six functions",
    ]);
    for (const item of site.selectedWork) {
      expect(item.title, item.slug).toMatch(/^[^:]+: [A-Z0-9]/);
    }
  });

  it("does not invent recruiter shorthand like Open to Work, Mag7, SF, or NYC", () => {
    const haystack = `${copy}\n${getVisitorFacingCopy()}`;
    expect(haystack).not.toMatch(/Open to Work/);
    expect(haystack).not.toMatch(/Mag7/);
    expect(haystack).not.toMatch(/\bSF\b/);
    expect(haystack).not.toMatch(/\bNYC\b/);
  });

  // rule:official-title
  it("uses one official title everywhere", () => {
    const title = site.positioning.currentRole;
    expect(title).toBe("Lead, AI Enablement & Factory Strategy");
    expect(site.experience[0].roles[0].title).toBe(title);
    expect(site.about.bio.join(" ")).toContain(title);

    const sources = [
      "content/site.ts",
      "app/layout.tsx",
      "components/sections/about.tsx",
    ].map(readSiteFile);
    for (const source of sources) {
      expect(source).not.toMatch(/Manager, AI/);
    }
    expect(readSiteFile("app/layout.tsx")).toContain(
      "jobTitle: site.positioning.currentRole",
    );
    expect(readSiteFile("components/sections/hero.tsx")).not.toContain(
      "currentRole",
    );
    expect(readSiteFile("components/sections/hero.tsx")).not.toContain(title);
  });

  it("keeps the document title short enough for a browser tab or search result", () => {
    const title = site.positioning.documentTitle;
    expect(title.startsWith(site.positioning.name)).toBe(true);
    expect(title.length).toBeLessThanOrEqual(60);
  });

  it("does not ship section eyebrows or heading descriptions", () => {
    expect(site.sections).not.toHaveProperty("writing");
    for (const section of Object.values(site.sections)) {
      expect(section).toEqual({ title: expect.any(String) });
    }

    const sectionFiles = ["about", "selected-work", "writing"].map((name) =>
      readSiteFile(`components/sections/${name}.tsx`),
    );
    for (const source of sectionFiles) {
      expect(source).not.toMatch(/eyebrow=/);
      expect(source).not.toMatch(/description=\{site\.sections\./);
    }
  });

  it("does not ship photos of Jarrod or third-party case-study images", () => {
    for (const item of site.selectedWork) {
      expect(item).not.toHaveProperty("image");
      expect(item.panel.value.length).toBeGreaterThan(0);
    }
    expect(site.about).not.toHaveProperty("photo");
    expect(existsSync(path.join(root, "public/images"))).toBe(false);
    expect(existsSync(path.join(root, "public/avatar.webp"))).toBe(false);
    expect(existsSync(path.join(root, "public/avatar-og.png"))).toBe(false);
  });

  it("ships one shared headline, value prop, and about story — not four public narratives", () => {
    expect(site.positioning.headline.length).toBeGreaterThan(0);
    expect(site.positioning.valueProp.length).toBeGreaterThan(0);
    expect(site.about.bio.length).toBeGreaterThan(0);

    const hero = readSiteFile("components/sections/hero.tsx");
    expect(hero).toContain("site.positioning.name");
    expect(hero).not.toContain("site.positioning.headline");
    expect(hero).not.toContain("headlineVariants");
    expect(hero).not.toContain("site.outreach");

    const page = readSiteFile("app/page.tsx");
    expect(page).not.toContain("headlineVariants");
    expect(page).not.toContain("site.outreach");
    expect(page).not.toMatch(/audience/i);
  });

  it("keeps paste-ready outreach off the public page while sharing the same narrative", () => {
    const { linkedin, email, intro } = site.outreach;
    expect(linkedin.length).toBeGreaterThan(0);
    expect(email.length).toBeGreaterThan(0);
    expect(intro.length).toBeGreaterThan(0);

    const outreach = `${linkedin}\n${email}\n${intro}`.toLowerCase();
    expect(
      outreach.includes("corporate operator") ||
        outreach.includes("product & strategy") ||
        outreach.includes("product and strategy"),
    ).toBe(true);
    expect(outreach).toContain("ai product");

    expect(copy).not.toContain(linkedin);
    expect(copy).not.toContain(email);
    expect(copy).not.toContain(intro);

    const hero = readSiteFile("components/sections/hero.tsx");
    const page = readSiteFile("app/page.tsx");
    expect(hero).not.toContain(linkedin);
    expect(hero).not.toContain(email);
    expect(hero).not.toContain(intro);
    expect(page).not.toContain(linkedin);
    expect(page).not.toContain(email);
    expect(page).not.toContain(intro);
  });

  it("keeps the content modules out of client components, so internal copy never ships as JS", () => {
    const clientSources = ["app", "components"]
      .flatMap((dir) =>
        readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
          .filter((file) => file.endsWith(".tsx"))
          .map((file) => readSiteFile(path.join(dir, file))),
      )
      .filter((source) => source.startsWith('"use client"'));
    expect(clientSources.length).toBeGreaterThan(0);
    for (const source of clientSources) {
      expect(source).not.toMatch(/^import (?!type )[^;]*from "@\/content\//m);
    }
  });

  it("ships one display face and one text face", () => {
    const layout = readSiteFile("app/layout.tsx");
    expect(layout).toContain("import { IBM_Plex_Sans, Newsreader }");
    expect(layout).not.toContain("IBM_Plex_Mono");
    expect(layout).not.toContain("Instrument_Serif");
    expect(layout.match(/from "next\/font\/google"/g) ?? []).toHaveLength(1);
  });

  it("renders section headings from the same content module", () => {
    const files = [
      ["components/sections/hero.tsx", "site.positioning.name"],
      ["components/sections/writing.tsx", "site.substack.name"],
      ["components/sections/about.tsx", "site.about.bio"],
      ["components/sections/about.tsx", "site.sections.about"],
      ["components/sections/selected-work.tsx", "site.sections.work"],
    ] as const;

    for (const [file, token] of files) {
      expect(readSiteFile(file)).toContain(token);
    }
  });

  it("ships a real PDF at the resume download path", () => {
    const pdf = readFileSync(path.join(root, "public/resume.pdf"));
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(3_000);
    expect(pdf.toString("latin1")).toContain("/Count 1");
    expect(pdf.includes("/Subtype /Image")).toBe(false);
    expect(pdf.includes("/XObject")).toBe(false);
  });

  it("pins the committed resume to the one-page file bytes", () => {
    const pdf = readFileSync(path.join(root, "public/resume.pdf"));
    expect(createHash("sha256").update(pdf).digest("hex")).toBe(
      "423866775ec6d842c28ba4e23635c6aa0424eff948441528c730a925c18d280b",
    );
  });

  it("ships the résumé the builder writes", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "jarrod-resume-"));
    try {
      const destination = path.join(directory, "resume.pdf");
      execFileSync(
        process.execPath,
        [path.join(root, "scripts/build-resume-pdf.mjs"), destination],
        { stdio: "pipe" },
      );
      const generated = readFileSync(destination);
      const committed = readFileSync(path.join(root, "public/resume.pdf"));
      expect(createHash("sha256").update(generated).digest("hex")).toBe(
        createHash("sha256").update(committed).digest("hex"),
      );
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  // rule:no-em-dashes
  it("does not use em-dashes in content files or rendered pages", () => {
    const emDash = /\u2014|&mdash;|&#8212;|&#x2014;/i;
    const hits: string[] = [];

    const contentDir = path.join(root, "content");
    for (const file of readdirSync(contentDir, {
      recursive: true,
      encoding: "utf8",
    })) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      if (emDash.test(readFileSync(path.join(contentDir, file), "utf8"))) {
        hits.push(`content/${file}`);
      }
    }

    if (emDash.test(getVisitorFacingCopy())) {
      hits.push("visitor-facing copy");
    }

    const outDir = path.join(root, "out");
    if (existsSync(outDir)) {
      for (const file of readdirSync(outDir, {
        recursive: true,
        encoding: "utf8",
      })) {
        if (!file.endsWith(".html")) continue;
        // Essay pages carry Jarrod's own prose from the feed.
        if (isFeedEssayFile(`out/${file}`)) continue;
        if (emDash.test(readFileSync(path.join(outDir, file), "utf8"))) {
          hits.push(`out/${file}`);
        }
      }
    }

    expect(hits).toEqual([]);
  });
});
