import postcss from "postcss";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");

const COLOR_FILES = ["app/icon.tsx", "lib/og.ts"] as const;
const HEX_OR_RGB =
  /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\brgba?\s*\(/;

const CSS_TO_PALETTE = [
  ["background", "bg"],
  ["foreground", "fg"],
  ["muted", "muted"],
  ["muted-foreground", "mutedForeground"],
  ["border", "border"],
  ["border-control", "borderControl"],
  ["surface", "surface"],
  ["card", "card"],
  ["accent", "accent"],
  ["accent-hover", "accentHover"],
  ["accent-foreground", "accentForeground"],
  ["ring", "hot"],
  ["hot", "hot"],
] as const;

function readSiteFile(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

function lightDarkPairs(
  css: string,
): Map<string, { light: string; dark: string }> {
  const direct = new Map<string, { light: string; dark: string }>();
  const alias = new Map<string, string>();
  const written =
    /--([a-z0-9-]+):\s*light-dark\(\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)/g;
  for (const match of css.matchAll(written)) {
    direct.set(match[1], {
      light: match[2].toLowerCase(),
      dark: match[3].toLowerCase(),
    });
  }
  const referenced = /--([a-z0-9-]+):\s*var\(\s*--([a-z0-9-]+)\s*\)/g;
  for (const match of css.matchAll(referenced)) {
    alias.set(match[1], match[2]);
  }
  const resolve = (
    name: string,
    seen = new Set<string>(),
  ): { light: string; dark: string } | undefined => {
    if (seen.has(name)) return undefined;
    seen.add(name);
    const pair = direct.get(name);
    if (pair) return pair;
    const next = alias.get(name);
    if (!next) return undefined;
    return resolve(next, seen);
  };
  const pairs = new Map<string, { light: string; dark: string }>();
  for (const name of new Set([...direct.keys(), ...alias.keys()])) {
    const pair = resolve(name);
    if (pair) pairs.set(name, pair);
  }
  return pairs;
}

describe("shared palette lock", () => {
  // rule:shared-palette
  it("imports icon and OG colors from the palette module with no color literals", () => {
    for (const file of COLOR_FILES) {
      const source = readSiteFile(file);
      expect(source, file).toMatch(/from ["']@\/lib\/palette["']/);
      expect(source.match(HEX_OR_RGB) ?? [], file).toEqual([]);
    }
  });

  it("keeps globals.css palette tokens in lockstep with the palette module", async () => {
    const { palette } = await import("@/lib/palette");
    const pairs = lightDarkPairs(readSiteFile("app/globals.css"));

    for (const [cssName, paletteKey] of CSS_TO_PALETTE) {
      const pair = pairs.get(cssName);
      expect(pair?.light, `light ${cssName}`).toBe(
        palette.light[paletteKey].toLowerCase(),
      );
      expect(pair?.dark, `dark ${cssName}`).toBe(
        palette.dark[paletteKey].toLowerCase(),
      );
    }
  });

  it("paints both themes from light-dark() and leaves class overrides as color-scheme", () => {
    const css = readSiteFile("app/globals.css");
    postcss.parse(css).walkAtRules("media", (rule) => {
      if (!rule.params.includes("prefers-color-scheme")) return;
      rule.walkDecls((declaration) => {
        expect(declaration.prop).not.toMatch(/^--|color-scheme/);
      });
    });
    // Black is the default whatever the device prefers.
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*dark;/);
    expect(css).toMatch(/\.light\s*\{\s*color-scheme:\s*light;\s*\}/);
    expect(css).toMatch(/\.dark\s*\{\s*color-scheme:\s*dark;\s*\}/);
  });

  it("keeps the page styles on tokens, with color literals only where they are declared", () => {
    const literal: string[] = [];
    postcss.parse(readSiteFile("app/ask.css")).walkDecls((declaration) => {
      const { prop, value, parent } = declaration;
      const selector =
        parent?.type === "rule" && "selector" in parent
          ? String(parent.selector)
          : "";
      const isToken = selector === "body" && prop.startsWith("--");
      // A mask only uses the alpha of its color.
      if (isToken || /mask/.test(prop)) return;
      if (HEX_OR_RGB.test(value)) literal.push(`${selector} ${prop}: ${value}`);
    });
    expect(literal).toEqual([]);
  });

  it("draws the icon and the share cards in black and white", async () => {
    const { iconColors, ogColors, palette } = await import("@/lib/palette");
    expect(iconColors.bg).toBe(palette.dark.bg);
    expect(ogColors.bg).toBe(palette.dark.bg);
    expect(ogColors.fg).toBe(palette.dark.fg);
  });
});
