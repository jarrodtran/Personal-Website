/** The single hex source for CSS, the favicon, and OG images. `hot` is the one color. */
export const palette = {
  light: {
    bg: "#ffffff",
    fg: "#0a0a0a",
    muted: "#f3f3f5",
    mutedForeground: "#5c5c63",
    border: "#dededf",
    borderControl: "#85858b",
    surface: "#fdfdfd",
    card: "#fdfdfd",
    accent: "#0a0a0a",
    accentHover: "#333336",
    accentForeground: "#ffffff",
    hot: "#1f6ea6",
  },
  dark: {
    bg: "#000000",
    fg: "#f5f5f5",
    muted: "#161618",
    mutedForeground: "#a1a1a6",
    border: "#242426",
    borderControl: "#727278",
    surface: "#0b0b0c",
    card: "#0b0b0c",
    accent: "#f5f5f5",
    accentHover: "#d4d4d8",
    accentForeground: "#000000",
    hot: "#6cabdd",
  },
} as const;

export type PaletteMode = keyof typeof palette;

export function hexRgb(hex: string): readonly [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Favicon: near-black mark with accent-foreground text. */
export const iconColors = {
  bg: palette.dark.bg,
  fg: palette.light.bg,
} as const;

/** OG images use the dark theme, with muted copy at 72% of foreground. */
export const ogColors = {
  bg: palette.dark.bg,
  fg: palette.dark.fg,
  accent: palette.dark.accent,
  border: palette.dark.border,
  muted: withAlpha(palette.dark.fg, 0.72),
} as const;
