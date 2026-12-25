import { site } from "@/content/site";
import { ogCard } from "@/lib/og-card";
import { ogSize } from "@/lib/og";

export const alt = `Case studies by ${site.positioning.name}`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function OpenGraphImage() {
  return ogCard({
    kicker: site.positioning.name,
    title: site.sections.work.title,
    line: site.sections.work.intro,
  });
}
