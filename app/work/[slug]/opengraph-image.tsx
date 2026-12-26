import { getSelectedWorkBySlug, selectedWorkSlugs, site } from "@/content/site";
import { ogCard } from "@/lib/og-card";
import { ogColors, ogSize } from "@/lib/og";

export const alt = `${site.positioning.name}'s work case studies`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-static";

export function generateStaticParams() {
  return selectedWorkSlugs().map((slug) => ({ slug }));
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getSelectedWorkBySlug(slug);
  const title = item?.title ?? site.positioning.name;
  const value = item?.panel.value ?? "";
  const label = item?.panel.label ?? site.positioning.valueProp;
  const kicker = item?.panel.kicker ?? "Case study";

  return ogCard({
    kicker,
    title,
    titleSize: 44,
    footer: `${site.positioning.name} · Case study`,
    line: (
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Geist, ArrowFallback",
            fontWeight: 700,
            fontSize: 64,
            color: ogColors.accent,
            lineHeight: 1,
          }}
        >
          {value}
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Geist, ArrowFallback",
            fontSize: 24,
            color: ogColors.muted,
            maxWidth: 560,
            lineHeight: 1.3,
          }}
        >
          {label}
        </div>
      </div>
    ),
  });
}
