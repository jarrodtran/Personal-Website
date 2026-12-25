import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { buildAnswers } from "@/content/answers";
import { site, siteUrl } from "@/content/site";
import { normalizeBasePath } from "@/lib/base-path";
import { chatData } from "@/lib/chat/data";

const OUT = join(process.cwd(), "out");

if (!existsSync(join(OUT, "index.html"))) {
  throw new Error("internal link test needs a production build in out/");
}

function htmlFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return path.endsWith(".html") ? [path] : [];
  });
}

function route(file: string): string {
  const path = relative(OUT, file).split("\\").join("/");
  return path === "index.html" ? "/" : `/${path.replace(/index\.html$/, "")}`;
}

function hrefs(html: string): string[] {
  return [...html.matchAll(/\shref="([^"]*)"/g)].map((match) => match[1]);
}

/** Every value of a double-quoted attribute, e.g. src, srcset, action. */
function attributes(html: string, name: string): string[] {
  return [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, "g"))].map(
    (match) => match[1],
  );
}

/** One candidate per srcset entry, dropping the width or density descriptor. */
function srcsetEntries(value: string): string[] {
  return value
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean);
}

const ORIGIN = new URL(siteUrl).origin;
const BASE_PATH = normalizeBasePath(process.env.BASE_PATH);

/** Resolve relative and same-origin links against the page serving them. */
function localUrl(value: string, from: string) {
  const url = new URL(value, `${ORIGIN}${BASE_PATH}${from}`);
  if (url.origin !== ORIGIN) return null;

  let path = url.pathname;
  if (BASE_PATH && (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`))) {
    path = path.slice(BASE_PATH.length) || "/";
  }
  return { path, fragment: decodeURIComponent(url.hash.slice(1)) };
}

function ids(html: string): Set<string> {
  return new Set(
    [...html.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]),
  );
}

/** A route or asset path to the file the static export serves for it. */
function fileFor(path: string): string {
  const clean = decodeURIComponent(path.split(/[?#]/)[0]);
  const direct = join(OUT, clean);
  if (existsSync(direct) && statSync(direct).isFile()) return direct;
  return join(direct, "index.html");
}

const { answers } = buildAnswers(chatData());
const answerIds = new Set(answers.map(({ id }) => id));

const pages = htmlFiles(OUT);
const pageIds = new Map(
  pages.map((file) => [route(file), ids(readFileSync(file, "utf8"))]),
);

describe("internal links in the built export", () => {
  it("resolves every internal href and fragment", () => {
    const missing: string[] = [];
    const brokenAnchors: string[] = [];

    for (const file of pages) {
      const from = route(file);
      for (const href of hrefs(readFileSync(file, "utf8"))) {
        if (!href) continue;

        const local = localUrl(href, from);
        if (!local) continue;

        const { path, fragment } = local;
        const resolved = fileFor(path);
        if (!existsSync(resolved)) {
          missing.push(`${from} -> ${href}`);
          continue;
        }

        if (fragment) {
          const targetIds = pageIds.get(route(resolved));
          // /#q-<id> opens one chat answer, so the answer has to exist.
          const answer = fragment.match(/^q-(.+)$/)?.[1];
          if (answer && route(resolved) === "/" && answerIds.has(answer)) {
            continue;
          }
          if (!targetIds || !targetIds.has(fragment)) {
            brokenAnchors.push(`${from} -> ${href}`);
          }
        }
      }
    }

    expect(missing, missing.join("\n")).toEqual([]);
    expect(brokenAnchors, brokenAnchors.join("\n")).toEqual([]);
  });

  it("resolves every internal src and srcset asset", () => {
    const missing: string[] = [];

    for (const file of pages) {
      const from = route(file);
      const html = readFileSync(file, "utf8");
      const candidates = [
        ...attributes(html, "src"),
        ...attributes(html, "srcset").flatMap(srcsetEntries),
      ];

      for (const value of candidates) {
        if (!value || value.startsWith("data:")) continue;
        const local = localUrl(value, from);
        if (!local) continue;
        const asset = fileFor(local.path);
        if (!existsSync(asset)) missing.push(`${from} -> ${value}`);
      }
    }

    expect(missing, missing.join("\n")).toEqual([]);
  });

  it("includes a valid recipient in every mailto", () => {
    const odd: string[] = [];

    for (const file of pages) {
      for (const href of hrefs(readFileSync(file, "utf8"))) {
        if (!href.toLowerCase().startsWith("mailto:")) continue;
        const address = href.slice("mailto:".length).split("?")[0];
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
          odd.push(`${route(file)} -> ${href}`);
        }
      }
    }

    expect(odd, odd.join("\n")).toEqual([]);
  });

  it("ships a nonempty résumé PDF", () => {
    expect(existsSync(join(OUT, "resume.pdf"))).toBe(true);
    expect(statSync(join(OUT, "resume.pdf")).size).toBeGreaterThan(1000);
  });

  it("resolves every link inside a chat answer, which the pages do not hold", () => {
    const missing = answers.flatMap(({ id, a }) =>
      hrefs(a)
        .map((href) => localUrl(href, "/"))
        .filter((local) => local && !existsSync(fileFor(local.path)))
        .map((local) => `${id} -> ${local?.path}`),
    );
    expect(missing).toEqual([]);
  });

  it("writes every chat answer out on /answers/, where search engines can read it", () => {
    const words = (html: string) =>
      html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    // Only <main>: the scripts after it repeat the answers as data.
    const html = readFileSync(join(OUT, "answers/index.html"), "utf8");
    const page = words(
      html.slice(html.indexOf("<main"), html.indexOf("</main>")),
    );
    const missing = answers
      // The random book picker only works in the chat.
      .filter(({ a }) => !a.includes("<button"))
      .filter(({ a }) => !page.includes(words(a).trim()))
      .map(({ id }) => id);
    // These two mention the newest essay once there is one.
    expect(missing.filter((id) => !["write", "sub"].includes(id))).toEqual([]);
    expect(readFileSync(join(OUT, "sitemap.xml"), "utf8")).toContain(
      `${siteUrl}/answers/`,
    );
    expect(hrefs(readFileSync(join(OUT, "index.html"), "utf8"))).toContain(
      `${BASE_PATH}/answers/`,
    );
  });

  it("reaches every case study in two clicks from the home page", () => {
    const paths = (file: string, from: string) =>
      hrefs(readFileSync(join(OUT, file), "utf8")).map(
        (href) => localUrl(href, from)?.path,
      );
    expect(paths("index.html", "/")).toContain("/work/");
    for (const { slug } of site.selectedWork) {
      expect(paths("work/index.html", "/work/")).toContain(`/work/${slug}/`);
    }
  });
});
