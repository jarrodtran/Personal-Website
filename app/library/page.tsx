import type { Metadata } from "next";
import { Fragment } from "react";
import { IBM_Plex_Mono, Newsreader } from "next/font/google";
import { siteContainer } from "@/components/section";
import { LibraryBrowser } from "@/components/library/library-browser";
import {
  booksByRecency,
  coverPath,
  currentlyReading,
  libraryCategories,
  spineCoverPath,
} from "@/content/library";
import { site, siteUrl } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { cn } from "@/lib/cn";
import { sortBooks, type ShelfBook } from "@/lib/library";

// Library-only faces: an italic display cut for the welcome line and a mono
// for the card-catalog labels. Scoped to this route, so other pages skip them.
const welcomeItalic = Newsreader({
  subsets: ["latin"],
  weight: "300",
  style: "italic",
  variable: "--font-library-italic",
  display: "swap",
});

const catalogMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-library-mono",
  display: "swap",
});

const path = "/library/";
const title = site.sections.library.title;
const description = `The books on ${site.positioning.name}'s shelf, by category.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: {
    type: "website",
    url: `${siteUrl}${path}`,
    title: `${title} · ${site.positioning.name}`,
    description,
    siteName: site.positioning.name,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} · ${site.positioning.name}`,
    description,
  },
};

export default function LibraryPage() {
  const reading = currentlyReading();
  const books: ShelfBook[] = booksByRecency().map((book, order) => {
    const cover = coverPath(book);
    const spine = spineCoverPath(book);
    return {
      slug: book.slug,
      title: book.title,
      author: book.author,
      ...(book.authorSort ? { authorSort: book.authorSort } : {}),
      category: book.category,
      order,
      ...(cover ? { src: withBasePath(cover) } : {}),
      ...(spine ? { spineSrc: withBasePath(spine) } : {}),
      ...(book.year ? { year: book.year } : {}),
      ...(book.olKey ? { olKey: book.olKey } : {}),
      ...(book.color ? { color: book.color } : {}),
      ...(reading.some(({ slug }) => slug === book.slug)
        ? { reading: true }
        : {}),
    };
  });

  return (
    <section
      id="library"
      className={cn(
        welcomeItalic.variable,
        catalogMono.variable,
        "bg-muted pt-6 pb-14 sm:pt-8 sm:pb-20",
      )}
    >
      <div className={cn(siteContainer, "text-center")}>
        <p className="font-library-mono text-muted-foreground text-[0.6875rem] tracking-[0.3em] uppercase">
          From my shelves at home
        </p>
        <h1 className="font-library-italic mt-2 text-[clamp(2.75rem,5vw,4rem)] leading-[0.95] tracking-[-0.01em] text-balance sm:text-[clamp(3.5rem,5vw,4rem)]">
          Welcome to my library
        </h1>
        {reading.length > 0 ? (
          <p className="text-small mt-2">
            Currently reading{" "}
            {reading.map((book, index) => (
              <Fragment key={book.slug}>
                {index > 0 ? " and " : null}
                <a
                  href={`#book-${book.slug}`}
                  className="-my-3 inline-block py-3 underline underline-offset-4"
                >
                  {book.title}
                </a>
              </Fragment>
            ))}
          </p>
        ) : null}
      </div>
      <div className="mt-4">
        {/* Server HTML is the default: sections, then author surname. */}
        <LibraryBrowser
          books={sortBooks(books, "category", libraryCategories)}
          categories={libraryCategories}
        />
      </div>
    </section>
  );
}
