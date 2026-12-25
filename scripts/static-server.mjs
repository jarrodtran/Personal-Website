// Serves a static export the way GitHub Pages does, for the browser checks.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const types = {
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

const siteBasePath = () => (process.env.BASE_PATH ?? "").replace(/\/$/, "");

/** @param {string} pathname */
export function withoutBasePath(pathname, basePath = siteBasePath()) {
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) {
    return pathname.slice(basePath.length);
  }
  return pathname;
}

/** Starts on a free port. `origin` includes BASE_PATH and has no final slash. */
export async function startOutServer(outDir = "out") {
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const stripped = withoutBasePath(pathname);
    const path = stripped.endsWith("/") ? `${stripped}index.html` : stripped;
    const file = join(outDir, normalize(decodeURIComponent(path)));
    try {
      const body = await readFile(file);
      response.writeHead(200, { "content-type": types[extname(file)] ?? "" });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve(undefined)),
  );
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("static server did not bind");
  }
  return {
    origin: `http://127.0.0.1:${address.port}${siteBasePath()}`,
    /** @returns {Promise<void>} */
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
