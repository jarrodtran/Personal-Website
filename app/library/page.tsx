import type { Metadata } from "next";
import { BackToChat } from "@/components/back-to-chat";
import { LibraryBrowser } from "@/components/library/library-browser";
import {
  booksByRecency,
  coverPath,
  currentlyReading,
  libraryCategories,
  spineCoverPath,
} from "@/content/library";
import { site } from "@/content/site";
import { withBasePath } from "@/lib/base-path";
import { pageMetadata } from "@/lib/metadata";
import { sortBooks, type ShelfBook } from "@/lib/library";

const { title } = site.sections.library;

export const metadata: Metadata = pageMetadata({
  title,
  description: `The books on ${site.positioning.name}'s shelf, by category.`,
  path: "/library/",
});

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
    <div id="library">
      <div className="ask page">
        <div className="sky">
          <div className="glow" aria-hidden="true" />
          <div className="wrap lead libh">
            <div>
              <BackToChat />
              <h1>My library</h1>
              <p className="intro">
                {books.length} books from my shelves at home.
              </p>
              <div className="lk">
                <a href={withBasePath("/#q-shelf")}>Pull a few for me</a>
              </div>
            </div>
            {reading.length > 0 ? (
              <div className="now">
                <h2>Currently reading</h2>
                <ul role="list" className="shelfg">
                  {reading.map((book) => {
                    const cover = coverPath(book);
                    return (
                      <li key={book.slug}>
                        <a href={`#book-${book.slug}`}>
                          <span className="cv2">
                            {cover ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={withBasePath(cover)} alt="" />
                            ) : (
                              <span>{book.title}</span>
                            )}
                          </span>
                          <b>{book.title}</b>
                          <span>{book.author}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="border-border border-t pt-8 pb-14 sm:pb-20">
        {/* Server HTML is the default: sections, then author surname. */}
        <LibraryBrowser
          books={sortBooks(books, "category", libraryCategories)}
          categories={libraryCategories}
        />
      </div>
    </div>
  );
}
