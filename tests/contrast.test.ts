import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, themes } from "@/lib/theme";

const css = readFileSync(path.resolve(__dirname, "../app/globals.css"), "utf8");

describe("theme contrast", () => {
  // rule:contrast-aa
  it("meets WCAG AA for body text and large text in both themes", () => {
    for (const theme of Object.values(themes)) {
      expect(
        contrastRatio(theme.foreground, theme.background),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.mutedForeground, theme.background),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.accent, theme.background),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.accentForeground, theme.accent),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(theme.foreground, theme.background),
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps the control border at least 3:1 in both themes", () => {
    for (const [mode, theme] of Object.entries(themes)) {
      for (const ground of [theme.background, theme.card]) {
        expect(
          contrastRatio(theme.borderControl, ground),
          `${mode} control on ${ground}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("underlines body-text links at 1px with a 3px offset", () => {
    expect(css).toMatch(/main p a/);
    expect(css).toMatch(/text-decoration-thickness:\s*1px/);
    expect(css).toMatch(/text-underline-offset:\s*3px/);
  });

  it("keeps the one color readable as text in both themes", () => {
    for (const [mode, theme] of Object.entries(themes)) {
      expect(
        contrastRatio(theme.hot, theme.background),
        mode,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
