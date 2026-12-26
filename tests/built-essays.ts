import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * What the build in out/ holds from the Substack feed. The feed is live, so the
 * same tests run before the first essay and after it; these say which it is.
 */

/** Whether the home page has its Writing section, which comes with the first essay. */
export function homeListsEssays(root: string): boolean {
  const html = readFileSync(path.join(root, "out/index.html"), "utf8");
  return html.includes('<section id="writing"');
}

/** Slugs of the essays with a page of their own, /writing/<slug>/. */
export function builtEssaySlugs(root: string): string[] {
  const dir = path.join(root, "out/writing");
  return readdirSync(dir).filter((name) =>
    existsSync(path.join(dir, name, "index.html")),
  );
}
