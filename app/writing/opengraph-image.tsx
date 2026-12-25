import { site } from "@/content/site";
import { ogCard } from "@/lib/og-card";
import { ogSize } from "@/lib/og";

export const alt = `${site.substack.name}: essays by ${site.positioning.name}`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function OpenGraphImage() {
  return ogCard({
    kicker: "Writing",
    title: site.substack.name,
    line: site.writing.archiveIntro,
  });
}
