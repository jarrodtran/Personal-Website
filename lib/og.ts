import { readFileSync } from "node:fs";
import { join } from "node:path";

export { ogColors } from "@/lib/palette";

export const ogSize = { width: 1200, height: 630 } as const;

const fontsRoot = join(process.cwd(), "lib/fonts");

const font = (name: string, file: string, weight: 400 | 600 | 700) => ({
  name,
  data: readFileSync(join(fontsRoot, file)),
  style: "normal" as const,
  weight,
});

export function loadOgFonts() {
  return [
    font("Geist", "Geist-Regular.ttf", 400),
    font("Geist", "Geist-SemiBold.ttf", 600),
    font("Geist", "Geist-Bold.ttf", 700),
    font("ArrowFallback", "ArrowFallback.ttf", 400),
  ];
}
