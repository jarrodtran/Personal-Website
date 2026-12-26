import { chromium } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { requireOutBuild, startOutServer } from "./browser-layout";

requireOutBuild("nav overflow test needs a production build in out/");

describe("header overflow before scripts load", () => {
  let origin = "";
  let close = async () => {};

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
  });

  afterAll(async () => {
    await close();
  });

  it.each(["light", "dark"] as const)(
    "keeps document scrollWidth inside the viewport at 768 with 200% text before scripts load in %s",
    async (colorScheme) => {
      const browser = await chromium.launch();
      const context = await browser.newContext({
        viewport: { width: 768, height: 800 },
        colorScheme,
        javaScriptEnabled: false,
      });
      const page = await context.newPage();
      await page.route("**/*", async (route) => {
        const request = route.request();
        if (request.resourceType() !== "document") {
          await route.continue();
          return;
        }
        const response = await route.fetch();
        const body = (await response.text()).replace(
          "<html",
          '<html style="font-size:200%"',
        );
        await route.fulfill({ response, body });
      });
      await page.goto(`${origin}/`, { waitUntil: "load" });
      const layout = await page.evaluate(() => ({
        scrollWidth: Math.max(
          document.documentElement.scrollWidth,
          document.body.scrollWidth,
        ),
        innerWidth: window.innerWidth,
      }));
      await browser.close();
      expect(
        layout.scrollWidth,
        `${colorScheme} 768 200% no-js scrollWidth`,
      ).toBeLessThanOrEqual(layout.innerWidth);
    },
  );
});
