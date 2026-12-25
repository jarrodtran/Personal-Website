import { chromium, type Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  chooseTheme,
  COLOR_SCHEMES,
  listTopLevelPageRoutes,
  requireOutBuild,
  settleLayoutPage,
  startOutServer,
  TEXT_SCALES,
} from "./browser-layout";

const outDir = requireOutBuild(
  "token values test needs a production build in out/",
);

/** Pages built from the shared type scale. The rest have their own in ask.css. */
const SCALE_ROUTES = ["/404.html", "/writing/"];
const WIDTHS = [320, 768, 1280] as const;

/** Runs in the page: text in `main` that is off the type scale or the palette. */
function collectOffScale(): string[] {
  const main = document.querySelector("main")!;
  // A new probe each time: changing one would start a transition.
  const read = (property: string, value: string) => {
    const probe = document.createElement("div");
    probe.style.cssText = `${property}: ${value}`;
    main.append(probe);
    const computed = getComputedStyle(probe).getPropertyValue(property);
    probe.remove();
    return computed;
  };
  const sizes = ["body", "small", "h1", "h2", "h3", "404"].map((name) =>
    parseFloat(read("font-size", `var(--text-${name})`)),
  );
  const colors = [
    "background",
    "foreground",
    "muted-foreground",
    "accent-foreground",
  ].map((name) => read("color", `var(--${name})`));

  const off: string[] = [];
  for (const element of main.querySelectorAll("*")) {
    const says = [...element.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
    if (!says || element.closest(".sr-only, script, style")) continue;
    const { fontSize, color } = getComputedStyle(element);
    const name = `"${element.textContent?.trim().slice(0, 40)}"`;
    if (!sizes.some((size) => Math.abs(size - parseFloat(fontSize)) < 0.75)) {
      off.push(`${name} is ${fontSize}`);
    }
    if (!colors.includes(color)) off.push(`${name} is ${color}`);
  }
  return off;
}

/** Runs in the page: text too small to read, and fields with a faint outline. */
function collectFaint(): string[] {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const visible = (element: Element) =>
    // The years behind the career line repeat the dates written on it.
    !element.closest(
      ".sr-only, .vh, [aria-hidden=true], [data-book-art], script, style",
    ) &&
    element.getBoundingClientRect().height > 1 &&
    getComputedStyle(element).visibility !== "hidden";

  const rgb = (value: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d")!;
    context.fillStyle = getComputedStyle(document.body).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  const luminance = (value: string) => {
    const [r, g, b] = rgb(value).map((channel) => {
      const c = channel / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };

  const faint: string[] = [];
  for (const element of document.querySelectorAll("body *")) {
    const says = [...element.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
    if (!says || !visible(element)) continue;
    const size = parseFloat(getComputedStyle(element).fontSize);
    // 12px at normal text size, and it has to grow with the reader's setting.
    if (size < root * 0.75 - 0.1) {
      faint.push(`"${element.textContent?.trim().slice(0, 40)}" is ${size}px`);
    }
  }
  const ground = getComputedStyle(document.body).backgroundColor;
  for (const field of document.querySelectorAll("input, select")) {
    if (!visible(field)) continue;
    const ratio = contrast(getComputedStyle(field).borderTopColor, ground);
    if (ratio < 3) faint.push(`#${field.id} outline is ${ratio.toFixed(2)}:1`);
  }
  return faint;
}

describe("type and color in built pages", () => {
  let origin = "";
  let close = async () => {};
  let browser: Browser;

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
    browser = await chromium.launch();
  });

  afterAll(async () => {
    await browser.close();
    await close();
  });

  async function check(routes: string[], collect: () => string[]) {
    const failures: string[] = [];
    for (const scheme of COLOR_SCHEMES) {
      for (const width of WIDTHS) {
        for (const scale of TEXT_SCALES) {
          const page = await browser.newPage({
            viewport: { width, height: 900 },
            reducedMotion: "reduce",
          });
          await chooseTheme(page, scheme);
          for (const route of routes) {
            await page.goto(`${origin}${route}`, { waitUntil: "load" });
            await settleLayoutPage(page, scheme, scale);
            for (const failure of await page.evaluate(collect)) {
              failures.push(
                `${route} ${width} ${scale}% ${scheme}: ${failure}`,
              );
            }
          }
          await page.close();
        }
      }
    }
    return failures;
  }

  it("keeps the essay archive and the 404 on the shared scale and palette", async () => {
    expect(await check(SCALE_ROUTES, collectOffScale)).toEqual([]);
  }, 120_000);

  it("keeps text at 12px or more, growing with the reader's setting, and field outlines at 3:1", async () => {
    const routes = [...listTopLevelPageRoutes(outDir), "/404.html"];
    expect(await check(routes, collectFaint)).toEqual([]);
  }, 240_000);
});
