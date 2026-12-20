import { site } from "@/content/site";
import { ogCard } from "@/lib/og-card";
import { ogSize } from "@/lib/og";

export const alt = `Résumé of ${site.positioning.name}`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function OpenGraphImage() {
  return ogCard({
    kicker: "Résumé",
    title: site.positioning.name,
    line: `Experience and education for ${site.positioning.name}, with a one-page PDF to download.`,
  });
}
