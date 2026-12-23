import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BookDialog } from "@/components/library/book-dialog";
import { Library } from "@/components/sections/library";
import { libraryBooks } from "@/content/library";

const [book] = libraryBooks;
const noop = () => {};

describe("currently reading", () => {
  it("shows the book on the home page and links to its panel", () => {
    const html = renderToStaticMarkup(<Library reading={[book]} />);
    expect(html.split("Currently reading").length - 1).toBe(1);
    expect(html).toContain(`/library/#book-${book.slug}`);
    expect(html).toContain(book.title);
  });

  it("labels two books once, not once per book", () => {
    const html = renderToStaticMarkup(
      <Library reading={libraryBooks.slice(0, 2)} />,
    );
    expect(html.split("Currently reading").length - 1).toBe(1);
  });

  it("uses the small covers, and the title for a book without one", () => {
    const coverless = { ...book, cover: undefined };
    const html = renderToStaticMarkup(<Library reading={[book]} />);
    expect(html).not.toMatch(/\/covers\/[\w-]+\.jpg/);
    expect(renderToStaticMarkup(<Library reading={[coverless]} />)).toContain(
      `>${book.title}</span>`,
    );
  });

  it("says nothing on the home page when no book is listed", () => {
    expect(renderToStaticMarkup(<Library reading={[]} />)).not.toContain(
      "Currently reading",
    );
  });

  it("labels the book's panel only while it is being read", () => {
    const panel = (reading?: boolean) =>
      renderToStaticMarkup(
        <BookDialog
          book={{ ...book, order: 0, reading }}
          position={0}
          total={1}
          onClose={noop}
          onStep={noop}
        />,
      );
    expect(panel(true)).toContain("Currently reading");
    expect(panel()).not.toContain("Currently reading");
  });
});
