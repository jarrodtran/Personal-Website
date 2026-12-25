import { chromium } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { palette } from "@/lib/palette";
import { requireOutBuild, startOutServer } from "./browser-layout";

function hexToRgb(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

requireOutBuild("theme-no-js test needs a production build in out/");

// rule:theme-no-js
describe("theme with JavaScript disabled", () => {
  let origin = "";
  let close = async () => {};

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
  });

  afterAll(async () => {
    await close();
  });

  async function paint(path: string, colorScheme: "light" | "dark") {
    const browser = await chromium.launch();
    const context = await browser.newContext({
      javaScriptEnabled: false,
      colorScheme,
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    await page.goto(`${origin}${path}`, { waitUntil: "load" });
    const styles = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      return {
        background: body.backgroundColor,
        color: body.color,
        htmlClass: document.documentElement.className,
        sun: getComputedStyle(document.querySelector(".theme-sun")!).display,
        moon: getComputedStyle(document.querySelector(".theme-moon")!).display,
      };
    });
    await browser.close();
    return styles;
  }

  it("paints black, with the switch showing its sun, whatever the OS prefers", async () => {
    for (const scheme of ["dark", "light"] as const) {
      for (const path of ["/", "/resume/", "/404.html"]) {
        const page = await paint(path, scheme);
        const where = `${path} on a ${scheme} device`;
        expect(page.background, where).toBe(hexToRgb(palette.dark.bg));
        expect(page.color, where).toBe(hexToRgb(palette.dark.fg));
        expect(page.sun, where).not.toBe("none");
        expect(page.moon, where).toBe("none");
      }
    }
  });
});
