import type { Browser } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engine, requireOutBuild, startOutServer } from "./browser-layout";

requireOutBuild("case motion test needs a production build in out/");

type Revealed = Window & { slid?: boolean };

/** The case study list, its pages, and the browser's own move between them. */
describe("case study motion", () => {
  let origin = "";
  let close = async () => {};
  let browser: Browser;

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
    browser = await engine.launch();
  });

  afterAll(async () => {
    await browser.close();
    await close();
  });

  async function openFirst(reducedMotion: "reduce" | "no-preference") {
    const page = await browser.newPage({ reducedMotion });
    await page.addInitScript(() => {
      addEventListener("pagereveal", (event) => {
        (window as Revealed).slid = !!(event as PageRevealEvent).viewTransition;
      });
    });
    await page.goto(`${origin}/work/`);
    await page.click(".caselist a");
    await page.waitForURL("**/work/*/");
    await page.waitForFunction(() => (window as Revealed).slid !== undefined);
    return page;
  }

  const drawing = () =>
    document
      .getAnimations()
      .some((a) => (a as CSSAnimation).animationName === "unlit");

  it("moves between pages and draws the picture", async () => {
    const page = await openFirst("no-preference");
    expect(await page.evaluate(() => (window as Revealed).slid)).toBe(true);
    expect(await page.evaluate(drawing)).toBe(true);
    await page.close();
  });

  it("does neither with reduced motion", async () => {
    const page = await openFirst("reduce");
    expect(await page.evaluate(() => (window as Revealed).slid)).toBe(false);
    expect(await page.evaluate(drawing)).toBe(false);
    await page.close();
  });
});
