import type { Browser, Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildAnswers } from "@/content/answers";
import { site } from "@/content/site";
import { chatData } from "@/lib/chat/data";
import { homeListsEssays } from "./built-essays";
import { engine, requireOutBuild, startOutServer } from "./browser-layout";

requireOutBuild("chat page test needs a production build in out/");

const { answers } = buildAnswers(chatData());
const question = (id: string) => answers.find((item) => item.id === id)!.q;

/** What unit tests cannot see: the chat across pages, links and reloads. */
describe("chat on the built site", { timeout: 60_000 }, () => {
  let origin = "";
  let close = async () => {};
  let browser: Browser;
  // What the pages tried to save. Nothing in this file reaches the real sheet.
  const saved: string[] = [];

  beforeAll(async () => {
    ({ origin, close } = await startOutServer());
    browser = await engine.launch();
  });

  afterAll(async () => {
    await browser.close();
    await close();
  });

  async function open(path: string): Promise<Page> {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    });
    const { unansweredUrl } = site.chat;
    if (unansweredUrl)
      await page.route(unansweredUrl, async (route) => {
        saved.push(route.request().postData() ?? "");
        await route.fulfill({ body: "ok" });
      });
    await page.goto(`${origin}${path}`, { waitUntil: "load" });
    return page;
  }

  const ready = (page: Page) =>
    page.waitForFunction(
      () =>
        document.querySelector<HTMLElement>(".chat")?.dataset.ready !==
        undefined,
    );
  const lastQuestion = (page: Page) =>
    expect.poll(() => page.locator("#log .m.q").last().textContent(), {
      timeout: 10_000,
    });

  it("answers a typed question and keeps the conversation across pages", async () => {
    const page = await open("/");
    await ready(page);
    await page.fill("#qin", "how big is your team");
    await page.press("#qin", "Enter");
    await lastQuestion(page).toContain("how big is your team");
    await expect
      .poll(() => page.locator("#log .m.a").last().textContent(), {
        timeout: 20_000,
      })
      .toContain("15");

    await page.getByRole("link", { name: "Case studies" }).first().click();
    await page.waitForURL(/\/work\/$/);
    await page.getByRole("link", { name: "Back to ChatJT" }).click();
    await ready(page);
    await expect
      .poll(() => page.locator("#log").textContent())
      .toContain("how big is your team");
    await page.close();
  });

  it("opens the answer a case study question links to", async () => {
    const page = await open("/work/apple-iphone-india/");
    const link = page.locator(".askb a").first();
    const text = (await link.textContent())!.trim();
    await link.click();
    await lastQuestion(page).toContain(text);
    await page.close();
  });

  it("opens a shared answer link", async () => {
    const page = await open("/#q-proud");
    await lastQuestion(page).toContain(question("proud"));
    await page.close();
  });

  it("opens the new home of an answer that was folded into another", async () => {
    const page = await open("/#q-back");
    await lastQuestion(page).toContain(question("left"));
    await page.close();
  });

  it("answers a subject it does not cover in words that fit, with buttons that work", async () => {
    const page = await open("/");
    await ready(page);
    await page.fill("#qin", "what is your salary");
    await page.press("#qin", "Enter");
    const log = page.locator("#log");
    await expect
      .poll(() => log.textContent(), { timeout: 20_000 })
      .toContain("I don’t talk about pay");
    await page.fill("#qin", "why did you leave apple");
    await page.press("#qin", "Enter");
    await log.locator(".none .cats button").first().click();
    await lastQuestion(page).toContain(question("left"));
    await page.close();
  });

  it("says so when it has no answer, and offers an email with the question in it", async () => {
    const page = await open("/");
    await ready(page);
    await page.fill("#qin", "why did you leave waymo");
    await page.press("#qin", "Enter");
    const email = page
      .locator("#log a[href^='mailto:']", { hasText: "Email me this" })
      .last();
    await email.waitFor({ timeout: 20_000 });
    expect(await email.getAttribute("href")).toContain("leave%20waymo");
    await page.close();
  });

  it("saves a question only when it has no answer, once, and says so", async () => {
    const on = !!site.chat.unansweredUrl;
    const page = await open("/");
    await ready(page);
    expect(await page.locator("#saved").count()).toBe(on ? 1 : 0);
    saved.length = 0;
    const emails = page.locator("#log a", { hasText: "Email me this" });
    await page.fill("#qin", "how big is your team");
    await page.press("#qin", "Enter");
    await lastQuestion(page).toContain("how big is your team");
    await page.fill("#qin", "why did you leave waymo, a@b.co");
    await page.press("#qin", "Enter");
    await emails.last().waitFor({ timeout: 20_000 });
    const expected = on ? ["why did you leave waymo, [email]"] : [];
    await expect.poll(() => saved).toEqual(expected);
    // Coming back to the page puts the conversation back without saving again.
    await page.reload({ waitUntil: "load" });
    await ready(page);
    await emails.last().waitFor({ timeout: 20_000 });
    expect(saved).toEqual(expected);
    await page.close();
  });

  it("shows typed markup as text", async () => {
    const page = await open("/");
    await ready(page);
    await page.fill("#qin", "<img src=x onerror=alert(1)> team size");
    await page.press("#qin", "Enter");
    await lastQuestion(page).toContain("<img src=x");
    expect(await page.locator("#log img[src=x]").count()).toBe(0);
    await page.close();
  });

  it("changes every text color at once when the theme is switched", async () => {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await ready(page);
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await page.waitForFunction(() =>
      document.documentElement.classList.contains("light"),
    );
    // Read straight after the change. A color still on its way is unreadable
    // on the new background.
    const colors = await page.evaluate(() =>
      ["body", "h1", ".whob button", "#log .m.a p", ".mark"].map(
        (selector) => getComputedStyle(document.querySelector(selector)!).color,
      ),
    );
    expect(new Set(colors)).toEqual(new Set(["rgb(10, 10, 10)"]));
    await page.close();
  });

  // rule:legacy-redirects
  it("sends old home anchors to the page that replaced them", async () => {
    for (const [anchor, target] of [
      ["work", "/work/"],
      // Once the home page lists essays, /#writing is a section of it again.
      ["writing", homeListsEssays(process.cwd()) ? "/" : "/writing/"],
      ["library", "/library/"],
    ]) {
      const page = await open(`/#${anchor}`);
      await expect
        .poll(() => new URL(page.url()).pathname, { timeout: 10_000 })
        .toMatch(new RegExp(`${target}$`));
      await page.close();
    }
    const page = await open("/#approach");
    await lastQuestion(page).toContain(question("principles"));
    await page.close();
  });
});
