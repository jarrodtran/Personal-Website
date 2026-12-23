import { site } from "@/content/site";
import { ogCard } from "@/lib/og-card";
import { ogSize } from "@/lib/og";
import {
  ESSAY_PLACEHOLDER_SLUG,
  formatPostDate,
  loadEssays,
} from "@/lib/writing";

export const alt = `An essay by ${site.positioning.name} in ${site.substack.name}`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-static";

export async function generateStaticParams() {
  const essays = await loadEssays(site.substack);
  return essays.length > 0
    ? essays.map(({ slug }) => ({ slug }))
    : [{ slug: ESSAY_PLACEHOLDER_SLUG }];
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const essays = await loadEssays(site.substack);
  const post = essays.find((essay) => essay.slug === slug)?.post;
  return ogCard({
    kicker: site.substack.name,
    title: post?.title ?? site.substack.name,
    line: `An essay by ${site.positioning.name}`,
    footer: post?.date ? formatPostDate(post.date) : site.positioning.name,
  });
}
