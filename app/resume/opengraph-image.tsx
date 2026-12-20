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
    line: `${site.positioning.currentRole}, ${site.experience[0].company}`,
    footer: "Experience and education, with a one-page PDF",
  });
}
