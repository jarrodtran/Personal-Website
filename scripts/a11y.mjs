import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import axe from "axe-core";
import { chromium } from "playwright-core";
import { startOutServer } from "./static-server.mjs";

const { origin: base, close } = await startOutServer();
const origin = `${base}/`;

const browser = await chromium.launch();
console.log(`a11y: Chromium ${browser.version()}`);
const failures = [];

/**
 * Black is the default whatever the device prefers. Load the page as someone
 * who chose this theme in the header.
 */
const chooseTheme = (page, theme) =>
  page.addInitScript((value) => localStorage.setItem("theme", value), theme);

const viewports = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 390, height: 844 },
};

// Every built page gets axe in both themes at both widths. Home keeps the
// full suite below; a case study also gets reflow coverage.
const caseStudyPath = "work/tesla-energy-ai-product/";
const axeRoutes = (await readdir("out", { recursive: true }))
  .filter((file) => file === "index.html" || file.endsWith("/index.html"))
  .map((file) => file.slice(0, -"index.html".length))
  // Next's internal copy of the 404 page; /404/ is the one served.
  .filter((route) => route !== "_not-found/")
  .sort();
// Meta-refresh stubs leave before axe can run; tests/legacy-redirects covers
// them.
const redirects = [];
for (const route of [...axeRoutes]) {
  const html = await readFile(join("out", route, "index.html"), "utf8");
  if (/<meta[^>]+http-equiv="refresh"/i.test(html)) {
    redirects.push(route);
    axeRoutes.splice(axeRoutes.indexOf(route), 1);
  }
}
for (const route of ["", caseStudyPath, "resume/", "library/"]) {
  if (!axeRoutes.includes(route)) {
    throw new Error(`a11y: out/${route}index.html is missing`);
  }
}
console.log(
  `a11y: axe on ${axeRoutes.length} pages; skipping redirects: ${redirects.join(", ") || "none"}`,
);

for (const route of axeRoutes) {
  for (const [device, viewport] of Object.entries(viewports)) {
    for (const colorScheme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport, colorScheme });
      await chooseTheme(page, colorScheme);
      await page.goto(`${origin}${route}`);
      await page.waitForFunction(
        (theme) => document.documentElement.classList.contains(theme),
        colorScheme,
      );
      // Let entrance fades finish, or axe measures text halfway through one.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter(
              ({ effect, timeline }) =>
                timeline === document.timeline &&
                Number.isFinite(effect.getComputedTiming().endTime),
            )
            .map(({ finished }) => finished.catch(() => {})),
        ),
      );
      await page.addScriptTag({ content: axe.source });
      const { violations } = await page.evaluate(() =>
        window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        }),
      );
      for (const violation of violations) {
        for (const node of violation.nodes) {
          failures.push(
            `${route || "/"} ${device}/${colorScheme} ${violation.id}: ${node.target.join(" ")} ${node.failureSummary.split("\n").slice(1).join(" ").trim()}`,
          );
        }
      }
      await page.close();
    }
  }
}

const narrow = await browser.newPage({ viewport: { width: 320, height: 640 } });
await narrow.goto(origin);
const reflowProblems = await narrow.evaluate(() => {
  const problems = [];
  if (document.documentElement.scrollWidth > window.innerWidth) {
    problems.push("the page scrolls sideways");
  }
  for (const control of document.querySelectorAll("a, button")) {
    if (control.getBoundingClientRect().width <= 1) continue;
    const name =
      control.textContent.trim() || control.getAttribute("aria-label");
    for (const icon of control.querySelectorAll("svg")) {
      const { width, height } = icon.getBoundingClientRect();
      if (width < height) {
        problems.push(`"${name}" squeezes its icon to ${width.toFixed(1)}px`);
      }
    }
    if (
      getComputedStyle(control).display !== "inline" &&
      control.scrollWidth > control.clientWidth
    ) {
      problems.push(`"${name}" overflows its box`);
    }
  }
  return problems;
});
failures.push(...reflowProblems.map((problem) => `320px: ${problem}`));
await narrow.close();

// Text resize: at 200% text the header must fall back or wrap instead of
// pushing its controls off screen.
for (const [width, height] of [
  [320, 640],
  [900, 800],
]) {
  const large = await browser.newPage({ viewport: { width, height } });
  await large.goto(origin);
  await large.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  await large.waitForTimeout(200);
  const clipped = await large.evaluate(() => {
    const problems = [];
    for (const control of document.querySelectorAll(
      "header a, header button",
    )) {
      const style = getComputedStyle(control);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.opacity === "0"
      ) {
        continue;
      }
      const box = control.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      if (box.left < -1 || box.right > window.innerWidth + 1) {
        const name =
          control.textContent.trim() || control.getAttribute("aria-label");
        problems.push(
          `"${name}" spans ${Math.round(box.left)}-${Math.round(box.right)}`,
        );
      }
    }
    return problems;
  });
  failures.push(
    ...clipped.map(
      (control) => `${width}px at 200% text: header control ${control}`,
    ),
  );
  await large.close();
}

const motion = await browser.newPage({ viewport: viewports.desktop });
await motion.goto(origin);
const title = await motion.title();
if (title.length === 0 || title.length > 60) {
  failures.push(`page title: ${title.length} characters, not 1 to 60`);
}
await motion.close();

const ready = (page) =>
  page.waitForFunction(
    () => document.querySelector(".chat")?.dataset.ready !== undefined,
  );

// The chat: reachable by keyboard, announced once, and still when asked.
const chat = await browser.newPage({
  viewport: viewports.desktop,
  reducedMotion: "reduce",
});
await chat.goto(origin);
await ready(chat);
await chat.focus("#qin");
await chat.keyboard.type("how big is your team");
await chat.keyboard.press("Enter");
const said = await chat
  .waitForFunction(
    () => /15 people/.test(document.querySelector("#said").textContent),
    undefined,
    { timeout: 15000 },
  )
  .then(
    () => true,
    () => false,
  );
if (!said) failures.push("chat: a typed question's answer is not announced");
const moving = await chat.evaluate(
  () =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === "running" &&
          animation.effect.getComputedTiming().activeDuration > 50,
      ).length,
);
if (moving > 0) {
  failures.push(`chat: ${moving} animations run under reduced motion`);
}
await chat.addScriptTag({ content: axe.source });
const { violations: chatViolations } = await chat.evaluate(() =>
  window.axe.run(document, {
    runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
  }),
);
for (const { id, nodes } of chatViolations) {
  failures.push(`chat after a question: ${id} on ${nodes[0].target.join(" ")}`);
}
await chat.close();

for (const [route, label, value] of [
  ["work/", "Case studies", "page"],
  [caseStudyPath, "Case studies", "true"],
  ["library/", "Library", "page"],
]) {
  const inner = await browser.newPage({ viewport: viewports.desktop });
  await inner.goto(`${origin}${route}`);
  const marked = await inner
    .locator('header nav[aria-label="Primary"] a[aria-current]')
    .evaluateAll((links) =>
      links.map((link) => [
        link.textContent.trim(),
        link.getAttribute("aria-current"),
      ]),
    );
  if (JSON.stringify(marked) !== JSON.stringify([[label, value]])) {
    failures.push(`primary nav: /${route} marks ${JSON.stringify(marked)}`);
  }
  await inner.close();
}

await browser.close();
await close();

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(
  [
    "a11y: all checks pass",
    "no axe violations at desktop and phone widths, light and dark",
    "nothing squeezed or overflowing at 320px",
    "page title within 60 characters",
    "a typed question is answered, announced, and still under reduced motion",
    "primary navigation marks the page you are on",
    "header controls stay on screen at 200% text",
  ].join("\n  "),
);
