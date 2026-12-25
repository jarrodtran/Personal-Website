import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BookDialog } from "@/components/library/book-dialog";
import LibraryPage from "@/app/library/page";
import { buildAnswers } from "@/content/answers";
import { currentlyReading, libraryBooks } from "@/content/library";
import { chatData } from "@/lib/chat/data";

const [book] = libraryBooks;
const noop = () => {};

describe("currently reading", () => {
  it("tells the chat which books are being read, with a cover when there is one", () => {
    const { reading } = chatData();
    expect(reading.map(({ title }) => title)).toEqual(
      currentlyReading().map(({ title }) => title),
    );
    for (const { src } of reading) {
      if (src) expect(src).toMatch(/\/library\/covers\//);
    }
  });

  it("answers with those books, and says so plainly when there are none", () => {
    const data = chatData();
    const answer = (reading: typeof data.reading) =>
      buildAnswers({ ...data, reading }).answers.find(({ id }) => id === "read")
        ?.a ?? "";
    for (const { title } of data.reading) {
      expect(answer(data.reading)).toContain(title);
    }
    expect(answer([])).toContain("Nothing listed right now");
  });

  it("shows them at the top of the library, linked to their panels", () => {
    const html = renderToStaticMarkup(<LibraryPage />);
    expect(html.split("Currently reading").length - 1).toBe(1);
    for (const { slug } of currentlyReading()) {
      expect(html).toContain(`href="#book-${slug}"`);
    }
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
