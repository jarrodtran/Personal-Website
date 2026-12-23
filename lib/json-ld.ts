import { site, siteUrl } from "@/content/site";
import type { WritingPost } from "@/lib/writing";

/** Shared @id, so every page's structured data points at one Person. */
export const personId = `${siteUrl}/#person`;

/** JSON-LD for a script tag, with "<" escaped so feed text cannot close it. */
export function jsonLdHtml(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const author = {
  "@type": "Person",
  "@id": personId,
  name: site.positioning.name,
  url: siteUrl,
};

/** Homepage only: Google reads the site name from WebSite on the root URL. */
export const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: site.positioning.name,
      alternateName: [site.substack.name, new URL(siteUrl).hostname],
      url: `${siteUrl}/`,
    },
    {
      "@type": "ProfilePage",
      url: `${siteUrl}/`,
      mainEntity: author,
    },
  ],
};

export function essayJsonLd(post: WritingPost & { path: string }) {
  const url = `${siteUrl}${post.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    url,
    mainEntityOfPage: url,
    image: `${url}opengraph-image.png`,
    ...(post.summary ? { description: post.summary } : {}),
    ...(post.date ? { datePublished: post.date } : {}),
    author,
  };
}
