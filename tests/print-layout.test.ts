import { chromium } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { selectedWorkSlugs } from "@/content/site";
import { chooseTheme, requireOutBuild, startOutServer } from "./browser-layout";

const builtPages = [
  "/",
  ...selectedWorkSlugs().map((slug) => `/work/${slug}/`),
  "/work/",
  "/resume/",
  "/library/",
  "/404.html",
];

requireOutBuild("print layout test needs a production build in out/");

/**
 * Printing is a real path off this site: a recruiter prints the home page or
 * saves a case study as PDF. On paper the page has to be one light sheet with
 * no sticky header, no buttons, and readable ink whatever the screen theme is.
 */
describe("print stylesheet", () => {
  let origin = "";
  let close = async () => {};

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
  });

  afterAll(async () => {
    await close();
  });

  async function readPrint(path: string, colorScheme: "light" | "dark") {
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      colorScheme,
    });
    await chooseTheme(page, colorScheme);
    await page.goto(`${origin}${path}`, { waitUntil: "domcontentloaded" });
    if (colorScheme === "dark") {
      await page.waitForFunction(() =>
        document.documentElement.classList.contains("dark"),
      );
    }
    await page.emulateMedia({ media: "print" });
    const print = await page.evaluate(() => {
      const style = (selector: string) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element) : null;
      };
      const body = getComputedStyle(document.body);
      const header = style("header");
      const footer = style("footer");
      const button = style(".chat button");
      const section = getComputedStyle(
        document.getElementById("experience") ??
          document.querySelector("main section") ??
          document.body,
      );
      const external = document.querySelector<HTMLAnchorElement>(
        ':is(main, #contact) a[href^="http"]',
      );
      const contact = document.getElementById("contact");
      const breaks = (
        selector: string,
        property: "breakAfter" | "breakInside",
      ) =>
        [...document.querySelectorAll(selector)].map(
          (element) => getComputedStyle(element)[property],
        );
      const shown = Object.fromEntries(
        [".facts button", ".path li button", ".chat", ".who", "#every"].map(
          (selector) => [
            selector,
            [...document.querySelectorAll(selector)].filter(
              (element) => element.getBoundingClientRect().height > 0,
            ).length,
          ],
        ),
      );
      return {
        shown,
        bodyBackground: body.backgroundColor,
        bodyColor: body.color,
        headerDisplay: header?.display ?? "missing",
        footerDisplay: footer?.display ?? "missing",
        buttonDisplay: button?.display ?? "none",
        sectionBackground: section.backgroundColor,
        externalUrlInPrint: external
          ? getComputedStyle(external, "::after").content
          : "",
        mainVisible:
          (document.querySelector("main")?.getBoundingClientRect().height ??
            0) > 0,
        h2BreakAfter: breaks("h2", "breakAfter"),
        workBreakInside: breaks(".facts button, .path li", "breakInside"),
        contactBreakBefore: contact
          ? getComputedStyle(contact).breakBefore
          : "missing",
      };
    });
    await page.emulateMedia({ media: "screen" });
    const screen = await page.evaluate(() => {
      const header = document.querySelector("header");
      return {
        headerDisplay: header ? getComputedStyle(header).display : "missing",
        bodyBackground: getComputedStyle(document.body).backgroundColor,
      };
    });
    await browser.close();
    return { print, screen };
  }

  it("prints the home page light with no header, footer, or buttons", async () => {
    const { print } = await readPrint("/", "dark");
    expect(print.bodyBackground).toBe("rgb(255, 255, 255)");
    expect(print.bodyColor).toBe("rgb(10, 10, 10)");
    expect(print.headerDisplay).toBe("none");
    expect(print.footerDisplay).toBe("none");
    expect(print.buttonDisplay).toBe("none");
    expect(print.sectionBackground).toBe("rgba(0, 0, 0, 0)");
    expect(print.mainVisible).toBe(true);
    expect(print.externalUrlInPrint).toContain("https://");
  });

  it("prints the four numbers and the career line, and leaves out the chat", async () => {
    const { print } = await readPrint("/", "dark");
    expect(print.shown).toEqual({
      ".facts button": 4,
      ".path li button": 5,
      ".chat": 0,
      ".who": 0,
      "#every": 0,
    });
  });

  it("prints a case study light in system dark mode", async () => {
    const { print } = await readPrint("/work/tesla-energy-ai-product/", "dark");
    expect(print.bodyBackground).toBe("rgb(255, 255, 255)");
    expect(print.headerDisplay).toBe("none");
    expect(print.bodyColor).toBe("rgb(10, 10, 10)");
  });

  it("prints case-study figures with their fills and without the back link", async () => {
    for (const slug of selectedWorkSlugs()) {
      for (const colorScheme of ["light", "dark"] as const) {
        const where = `/work/${slug}/ ${colorScheme}`;
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ colorScheme });
          await chooseTheme(page, colorScheme);
          await page.goto(`${origin}/work/${slug}/`, {
            waitUntil: "domcontentloaded",
          });
          await page.emulateMedia({ media: "print" });
          const view = await page.evaluate(() => {
            const back = document.querySelector(".backl");
            // Bars and dots are drawn with background colors, which the
            // browser drops on paper unless print-color-adjust is exact.
            const filled = [...document.querySelectorAll(".pic, .pic *")]
              .map((el) => getComputedStyle(el))
              .filter(
                (cs) =>
                  cs.backgroundColor !== "rgba(0, 0, 0, 0)" ||
                  cs.backgroundImage !== "none",
              );
            return {
              hasBack: Boolean(back),
              backShown: back
                ? getComputedStyle(back).display !== "none"
                : false,
              filled: filled.length,
              dropped: filled.filter((cs) => cs.printColorAdjust !== "exact")
                .length,
              shadows: filled.filter((cs) => cs.boxShadow !== "none").length,
            };
          });
          expect(view.hasBack, where).toBe(true);
          expect(view.backShown, where).toBe(false);
          expect(view.dropped, where).toBe(0);
          expect(view.shadows, where).toBe(0);
        } finally {
          await browser.close();
        }
      }
    }
  }, 120_000);

  it("leaves the screen layout untouched", async () => {
    const { screen } = await readPrint("/", "dark");
    expect(screen.headerDisplay).not.toBe("none");
    expect(screen.bodyBackground).not.toBe("rgb(255, 255, 255)");
  });

  it("keeps headings with the next block, keeps work rows whole, and lets contact flow", async () => {
    const { print } = await readPrint("/", "light");
    const filled = (values: string[], expected: string) =>
      values.length === 0 ? ["missing"] : values.map(() => expected);
    expect({
      h2BreakAfter: print.h2BreakAfter,
      workBreakInside: print.workBreakInside,
      contactBreakBefore: print.contactBreakBefore,
    }).toEqual({
      h2BreakAfter: filled(print.h2BreakAfter, "avoid"),
      workBreakInside: filled(print.workBreakInside, "avoid"),
      contactBreakBefore: "auto",
    });
  });

  it("covers every built page", async () => {
    for (const path of builtPages) {
      const { print } = await readPrint(path, "light");
      expect(print.headerDisplay, path).toBe("none");
    }
  }, 120_000);
});
