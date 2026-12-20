/**
 * Page weight report: what each built page downloads before any scrolling,
 * broken down by type. Run after `pnpm build`:
 *
 *   pnpm weight                 # phone and desktop tables
 *   pnpm weight --json out.json # also write the raw numbers
 *
 * Each page loads in a fresh Chromium context (cold cache) at a fixed
 * viewport, waits for the network to go idle, and never scrolls, so
 * lazy images below the fold do not count. Next.js link prefetches that
 * fire on idle do count, under "Other", because a visitor downloads them.
 *
 * Sizes are bytes over the wire as GitHub Pages would send them: text
 * types (HTML, CSS, JS, SVG, JSON, RSC payloads) are gzipped at level 9
 * here, binary types (images, fonts) are counted raw. Raw totals are in
 * the JSON output.
 *
 * Meta-refresh pages (such as /work/) are measured as their own document
 * only: the redirect target is blocked so its weight is not double counted.
 *
 * This is a report, not a gate. The JS budget on / lives in js-size.mjs.
 */
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright-core";

const outDir = "out";
const basePath = (process.env.BASE_PATH ?? "").replace(/\/$/, "");

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 800 },
};

const TYPES = ["html", "css", "js", "font", "image", "other"];
const LABELS = {
  html: "HTML",
  css: "CSS",
  js: "JS",
  font: "Fonts",
  image: "Images",
  other: "Other",
};

const contentTypes = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

const args = process.argv.slice(2);
const jsonAt = args.indexOf("--json");
const jsonPath = jsonAt === -1 ? null : args[jsonAt + 1];

function withoutBasePath(pathname) {
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) {
    return pathname.slice(basePath.length);
  }
  return pathname;
}

/** Every built page: each index.html route, plus the 404 page. */
function listRoutes() {
  const routes = [];
  function visit(dir, urlPath) {
    for (const name of readdirSync(dir)) {
      if (/^[._]/.test(name) || name === "404") continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        visit(full, `${urlPath}${name}/`);
      } else if (name === "index.html") {
        routes.push(`/${urlPath}`);
      }
    }
  }
  visit(outDir, "");
  routes.sort();
  routes.push("/404.html");
  return routes;
}

function classify(resourceType, url) {
  if (resourceType === "document") return "html";
  if (resourceType === "stylesheet") return "css";
  if (resourceType === "script") return "js";
  if (resourceType === "font") return "font";
  if (resourceType === "image") return "image";
  const ext = extname(new URL(url).pathname);
  if (ext === ".css") return "css";
  if (ext === ".js") return "js";
  if (ext === ".woff2" || ext === ".woff") return "font";
  if (/^\.(png|jpe?g|webp|avif|gif|svg|ico)$/.test(ext)) return "image";
  return "other";
}

function isCompressible(contentType) {
  return /^(text\/|application\/(json|javascript|xml)|image\/svg)/.test(
    contentType ?? "",
  );
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const stripped = withoutBasePath(pathname);
  const path = stripped.endsWith("/") ? `${stripped}index.html` : stripped;
  const file = join(outDir, normalize(decodeURIComponent(path)));
  try {
    const body = await readFile(file);
    response.writeHead(200, {
      "content-type": contentTypes[extname(file)] ?? "",
    });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}${basePath}`;

async function measure(browser, route, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const entries = [];
  const pending = [];
  let documents = 0;

  // Block a second navigation (meta refresh) so only this page is counted.
  await page.route("**/*", (routeHandle) => {
    const request = routeHandle.request();
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      documents += 1;
      if (documents > 1) return routeHandle.abort();
    }
    return routeHandle.continue();
  });

  page.on("response", (response) => {
    if (!response.url().startsWith("http://127.0.0.1")) return;
    if (response.status() !== 200) return;
    pending.push(
      response
        .body()
        .then((body) => {
          const contentType = response.headers()["content-type"];
          const wire = isCompressible(contentType)
            ? gzipSync(body, { level: 9 }).length
            : body.length;
          entries.push({
            url: response.url().slice(origin.length) || "/",
            type: classify(response.request().resourceType(), response.url()),
            raw: body.length,
            wire,
          });
        })
        .catch(() => {}),
    );
  });

  await page.goto(`${origin}${route}`, { waitUntil: "load" });
  await page
    .waitForLoadState("networkidle", { timeout: 10_000 })
    .catch(() => {});
  await Promise.all(pending);
  await context.close();

  const byType = Object.fromEntries(
    TYPES.map((type) => [type, { requests: 0, raw: 0, wire: 0 }]),
  );
  for (const entry of entries) {
    byType[entry.type].requests += 1;
    byType[entry.type].raw += entry.raw;
    byType[entry.type].wire += entry.wire;
  }
  const total = entries.reduce(
    (sum, entry) => ({
      requests: sum.requests + 1,
      raw: sum.raw + entry.raw,
      wire: sum.wire + entry.wire,
    }),
    { requests: 0, raw: 0, wire: 0 },
  );
  return { route, byType, total, entries, redirect: documents > 1 };
}

const kb = (bytes) => (bytes ? `${(bytes / 1024).toFixed(1)}` : "0");

function table(results) {
  const head = ["Page", ...TYPES.map((t) => LABELS[t]), "Total", "Requests"];
  const rows = results.map((result) => [
    `\`${result.route}\`${result.redirect ? " (redirect)" : ""}`,
    ...TYPES.map((type) => kb(result.byType[type].wire)),
    `**${kb(result.total.wire)}**`,
    String(result.total.requests),
  ]);
  return [
    `| ${head.join(" | ")} |`,
    `| ${head.map((_, i) => (i === 0 ? "---" : "---:")).join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ].join("\n");
}

const browser = await chromium.launch();
const routes = listRoutes();
const report = {};
try {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    report[name] = [];
    for (const route of routes) {
      report[name].push(await measure(browser, route, viewport));
    }
    console.log(
      `\n### ${name[0].toUpperCase()}${name.slice(1)} (${viewport.width}x${viewport.height}), kB over the wire\n`,
    );
    console.log(table(report[name]));
  }
} finally {
  await browser.close();
  server.close();
}

console.log(
  "\nText types gzipped at level 9, images and fonts raw. No scrolling, cold cache.",
);

if (jsonPath) {
  writeFileSync(
    jsonPath,
    `${JSON.stringify({ viewports: VIEWPORTS, report }, null, 2)}\n`,
  );
  console.log(`Wrote ${jsonPath}`);
}
