import { chromium, type Browser, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { requireOutBuild, startOutServer } from "./browser-layout";
import { resume } from "@/content/resume";

requireOutBuild("résumé print test needs a production build in out/");

/**
 * A recruiter who presses Print on /resume/ should get a résumé: at most two
 * Letter pages, contact details under the name, every role and the
 * education intact, and nothing from the site around it (the back link, the
 * closing contact block, social links spelled out as URLs).
 */
describe("résumé print", () => {
  let origin = "";
  let close = async () => {};
  let browser: Browser;

  beforeAll(async () => {
    const server = await startOutServer();
    origin = server.origin;
    close = server.close;
    browser = await chromium.launch();
  });

  afterAll(async () => {
    await browser.close();
    await close();
  });

  async function printed(colorScheme: "light" | "dark"): Promise<Page> {
    const page = await browser.newPage({ colorScheme });
    await page.goto(`${origin}/resume/`, { waitUntil: "networkidle" });
    await page.emulateMedia({ media: "print", colorScheme });
    return page;
  }

  it("fits on one or two Letter pages in either theme", async () => {
    for (const colorScheme of ["light", "dark"] as const) {
      const page = await printed(colorScheme);
      try {
        const pdf = await page.pdf({ format: "Letter" });
        const pages = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g);
        expect(pages?.length, `${colorScheme} page count`).toBeLessThanOrEqual(
          2,
        );
      } finally {
        await page.close();
      }
    }
  });

  it("never splits a role other than the first across pages", async () => {
    const page = await printed("light");
    try {
      const rules = await page.evaluate(() =>
        [...document.querySelectorAll(".resume-role")]
          .slice(1)
          .map((el) => getComputedStyle(el).breakInside),
      );
      expect(rules.length).toBeGreaterThan(2);
      expect(new Set(rules)).toEqual(new Set(["avoid"]));
      // Roles must still allow a page break between them.
      const after = await page.evaluate(() =>
        [...document.querySelectorAll(".resume-role > *")].map(
          (el) => getComputedStyle(el).breakAfter,
        ),
      );
      expect(new Set(after)).toEqual(new Set(["auto"]));
    } finally {
      await page.close();
    }
  });

  it("prints contact details under the name and leaves the site chrome off", async () => {
    const page = await printed("light");
    try {
      const view = await page.evaluate(() => {
        const shown = (selector: string) =>
          [...document.querySelectorAll<HTMLElement>(selector)].some(
            (el) => el.getClientRects().length > 0,
          );
        const h1 = document.querySelector("h1")!.getBoundingClientRect();
        const contact = document.querySelector<HTMLElement>(
          "[data-print-contact]",
        );
        return {
          text: document.body.innerText,
          contactText: contact?.innerText ?? "",
          contactBelowName: contact
            ? contact.getBoundingClientRect().top >= h1.bottom
            : false,
          backLink: shown(".backl"),
          glow: shown(".resume .glow, .resume .spot"),
          siteEnd: shown(".site-end"),
        };
      });
      for (const part of resume.contact) {
        expect(view.contactText).toContain(part.text);
      }
      expect(view.contactBelowName).toBe(true);
      expect(view.backLink).toBe(false);
      // The glow overlaps the first role and blanks it out in the PDF.
      expect(view.glow).toBe(false);
      expect(view.siteEnd).toBe(false);
      expect(view.text).not.toMatch(/\(https?:\/\//);
      for (const role of resume.roles) {
        expect(view.text).toContain(role.title);
      }
      for (const entry of resume.education) {
        expect(view.text).toContain(entry.school);
      }
    } finally {
      await page.close();
    }
  });

  it("keeps the contact line off the screen page", async () => {
    const page = await browser.newPage();
    try {
      await page.goto(`${origin}/resume/`, { waitUntil: "networkidle" });
      const shown = await page
        .locator("[data-print-contact]")
        .evaluate((el) => el.getClientRects().length > 0);
      expect(shown).toBe(false);
    } finally {
      await page.close();
    }
  });
});
