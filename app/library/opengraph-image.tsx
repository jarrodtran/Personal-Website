import { site } from "@/content/site";
import { ogCard } from "@/lib/og-card";
import { ogSize } from "@/lib/og";

export const alt = `${site.sections.library.title}: the books on ${site.positioning.name}'s shelf`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function OpenGraphImage() {
  return ogCard({
    kicker: site.sections.library.title,
    title: "Welcome to my library",
    line: `The books on ${site.positioning.name}'s shelf, by category.`,
  });
}
