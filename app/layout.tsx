import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Footer } from "@/components/footer";
import { Nav } from "@/components/nav";
import { Providers } from "@/components/providers";
import { site, siteUrl } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { jsonLdHtml, personId } from "@/lib/json-ld";
import { palette } from "@/lib/palette";
import "./ask.css";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: site.positioning.documentTitle,
    template: `%s · ${site.positioning.name}`,
  },
  description: site.positioning.valueProp,
  twitter: {
    card: "summary_large_image",
    title: site.positioning.documentTitle,
    description: site.positioning.valueProp,
  },
  icons: {
    icon: withBasePath("/icon.png"),
    apple: {
      url: withBasePath("/apple-icon.png"),
      sizes: "180x180",
      type: "image/png",
    },
  },
};

export const viewport: Viewport = { themeColor: palette.dark.bg };

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": personId,
  name: site.positioning.name,
  url: siteUrl,
  jobTitle: site.positioning.currentRole,
  worksFor: { "@type": "Organization", name: site.experience[0].company },
  description: site.positioning.valueProp,
  email: `mailto:${site.contact.email}`,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Houston",
    addressRegion: "TX",
    addressCountry: "US",
  },
  alumniOf: { "@type": "CollegeOrUniversity", name: "University at Buffalo" },
  sameAs: [site.contact.linkedin, site.substack.url, site.contact.x],
  knowsAbout: site.knowsAbout,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={geist.variable} suppressHydrationWarning>
      <head>
        {/* Inline, because the browser looks for it before ask.css is sure to
            have loaded and drops the page transition when it is missing. */}
        <style>
          {
            "@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}"
          }
        </style>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdHtml(personJsonLd) }}
        />
      </head>
      <body className="bg-background text-foreground min-h-screen font-sans antialiased">
        <Providers>
          <a
            href="#content"
            className="focus:bg-card focus:text-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:inline-flex focus:min-h-11 focus:items-center focus:px-4"
          >
            Skip to content
          </a>
          <Nav name={site.positioning.name} items={site.nav} />
          <main
            id="content"
            tabIndex={-1}
            className="scroll-mt-24 focus:outline-none"
          >
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
