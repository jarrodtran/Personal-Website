import type { Metadata } from "next";
import { site, siteUrl } from "@/content/site";
import { writingFeedUrl } from "@/lib/writing";

const feed = writingFeedUrl(site.substack);

export const homeMetadata: Metadata = {
  // Proves to Google Search Console that Jarrod owns the site. It is checked
  // again from time to time, so it stays, as does public/google*.html.
  verification: { google: "hInIgIWtxJrM1BSz4cFsLwkaBo3WhOlHligHXUxS_d4" },
  alternates: {
    canonical: "/",
    ...(feed ? { types: { "application/rss+xml": feed } } : {}),
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    title: site.positioning.documentTitle,
    description: site.positioning.valueProp,
    siteName: site.positioning.name,
    locale: "en_US",
  },
};

/** Title, description, canonical and share tags for one page. */
export function pageMetadata({
  title,
  description,
  path,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
}): Metadata {
  const shared = `${title} · ${site.positioning.name}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      url: `${siteUrl}${path}`,
      title: shared,
      description,
      siteName: site.positioning.name,
      locale: "en_US",
    },
    twitter: { card: "summary_large_image", title: shared, description },
  };
}
