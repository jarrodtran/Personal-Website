import { libraryBooks } from "@/content/library";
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
    title: "From my shelves at home",
    line: `${libraryBooks.length} books, shelved by category`,
  });
}
